"""Exercise observable checks and CI handoff with real files and CLI processes."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts/doc_ci.py'
sys.path.insert(0, str(ROOT / 'scripts'))
import doc_ci
from build_dictionary import build_entries, column_cut


class DocumentCI(unittest.TestCase):
    def setUp(self):
        temporary_root = Path(os.environ.get('TMPDIR', Path.home() / '.cache/doc-ci-tests'))
        temporary_root.mkdir(parents=True, exist_ok=True)
        self.scratch = tempfile.TemporaryDirectory(dir=temporary_root)
        self.addCleanup(self.scratch.cleanup)
        self.root = Path(self.scratch.name)
        self.doc = self.root / 'manual.md'
        # Authored test data exercises the schema and decisions without redistributing
        # the official dictionary. It is not a production STE vocabulary.
        self.dictionary = self.root / 'fixture-dictionary.json'
        fixture = []
        for spelling, pos, approved in [('check', 'n', True), ('check', 'v', False), ('ask', 'v', False)]:
            fixture.append({'id': f'fixture:{spelling}:{pos}', 'headword': spelling,
                            'part_of_speech': pos, 'approved': approved,
                            'lookup_terms': [spelling], 'forms': [],
                            'meaning_or_alternatives': 'Authored test fixture.',
                            'source': {'pdf_pages': []}})
        self.dictionary.write_text(json.dumps({'schema_version': 1, 'entries': fixture}), encoding='utf-8')

    def command(self, *args):
        command_args = list(map(str, args))
        if command_args[0] in ('scan', 'lookup') and '--dictionary' not in command_args:
            command_args += ['--dictionary', str(self.dictionary)]
        return subprocess.run([sys.executable, str(SCRIPT), *command_args], capture_output=True, text=True)

    def scan(self, text, mode='procedural', glossary=None):
        self.doc.write_text(text, encoding='utf-8')
        args = ['scan', self.doc, '--mode', mode, '--format', 'json']
        if glossary:
            args += ['--glossary', glossary]
        result = self.command(*args)
        self.assertIn(result.returncode, (0, 1), result.stderr)
        return result, json.loads(result.stdout)

    def save_report(self, report):
        path = self.root / 'scan.json'
        path.write_text(json.dumps(report), encoding='utf-8')
        return path

    def review(self, report):
        # A contract fixture for the merger, not a claim that a model ran.
        return {'schema_version': 1, 'scan_id': report['scan_id'], 'documents': [
            {'path': d['path'], 'sha256': d['sha256'],
             'checks': {key: {'status': 'pass', 'reason': 'Test fixture for the review contract.'} for key in doc_ci.RULE_GROUPS},
             'candidate_decisions': [{'id': c['id'], 'decision': 'accepted', 'reason': 'Test fixture decision.'}
                                     for c in d['vocabulary_candidates']], 'findings': []}
            for d in report['documents']]}

    def complete(self, report, review=None, output=None):
        args = ['complete', self.save_report(report), '--format', 'json']
        if review is not None:
            path = self.root / 'review.json'
            path.write_text(json.dumps(review), encoding='utf-8')
            args += ['--review', path]
        if output:
            args += ['--output', output]
        return self.command(*args)

    def glossary(self, terms):
        p = self.root / 'glossary.json'
        p.write_text(json.dumps({'terms': terms}), encoding='utf-8')
        return p

    def test_procedural_boundary_and_descriptive_limit(self):
        twenty = ' '.join(['the'] * 20) + '.'
        good, report = self.scan(twenty)
        self.assertEqual(good.returncode, 0)
        bad, report = self.scan(' '.join(['the'] * 21) + '.')
        self.assertEqual(bad.returncode, 1)
        issue = report['documents'][0]['findings'][0]
        self.assertEqual((issue['rule'], issue['word_count'], issue['line']), ('STE-5.1', 21, 1))
        good, _ = self.scan(' '.join(['the'] * 25) + '.', mode='descriptive')
        self.assertEqual(good.returncode, 0)
        bad, _ = self.scan(' '.join(['the'] * 26) + '.', mode='descriptive')
        self.assertEqual(bad.returncode, 1)

    def test_counting_constructs(self):
        cases = [
            ('Put the two covers (3) on the frame (8).', 9),
            ('Make sure that the output voltage is 24 volts.', 8),
            ('Read the “System Status” label before the test.', 7),
            ('Remove the HIGH-VOLTAGE-INPUT cover.', 4),
            ('Examine the No. 7 connector.', 4),
            ('Use a three-step procedure.', 4)]
        for text, expected in cases:
            with self.subTest(text=text):
                _, report = self.scan(text)
                self.assertEqual(report['documents'][0]['coverage']['counted_words'], expected)

    def test_mixed_document_keeps_counts_for_agent_classification(self):
        _, report = self.scan(' '.join(['the'] * 22) + '.', mode='descriptive')
        metric = report['documents'][0]['sentence_metrics'][0]
        self.assertEqual((metric['word_count'], metric['limit']), (22, 25))

    def test_proper_names_use_explicit_glossary(self):
        terms = [{'term': 'Test Systems Group', 'kind': 'proper_noun', 'definition': 'The sample organization.'},
                 {'term': 'Alice Martin', 'kind': 'proper_noun', 'definition': 'The sample report reader.'}]
        _, report = self.scan('The report from Test Systems Group is for Alice Martin.', glossary=self.glossary(terms))
        self.assertEqual(report['documents'][0]['coverage']['counted_words'], 7)

    def test_frontmatter_headings_code_links_and_quotes(self):
        text = '''---
name: a; b
---
# Heading; not prose

Remove the `a; b` cover.
Use the [test](https://example.test/a;b) procedure.
Read "a; b".

```python
# <!-- ste:invalid
print('a; b')
```

    literal; code
'''
        result, report = self.scan(text)
        self.assertEqual(result.returncode, 0)
        self.assertEqual(report['documents'][0]['coverage']['sentences'], 3)

    def test_blockquote_is_checked_and_offsets_are_preserved(self):
        result, report = self.scan('# Title\n\n> Remove the cover; then start.\n')
        self.assertEqual(result.returncode, 1)
        item = report['documents'][0]['findings'][0]
        self.assertEqual((item['rule'], item['line'], item['column']), ('STE-8.1', 3, 19))

    def test_multiple_sentences_wrapping_decimals_and_abbreviations(self):
        _, report = self.scan('Read the U.S. report.\nUse version 3.14. Start at 10 a.m.')
        self.assertEqual(report['documents'][0]['coverage']['sentences'], 3)

    def test_paragraph_limit_and_separate_steps(self):
        result, report = self.scan(' '.join(['Read the file.'] * 7), mode='descriptive')
        self.assertEqual(result.returncode, 1)
        self.assertEqual(report['documents'][0]['findings'][0]['rule'], 'STE-6.6')
        result, _ = self.scan('\n'.join(f'{i}. Read the file.' for i in range(1, 8)))
        self.assertEqual(result.returncode, 0)

    def test_nested_list_and_table_prose_are_checked(self):
        result, report = self.scan('1. Read the file.\n    - Start the test; stop.\n\n| Action | Result |\n|---|---|\n| Read the file; stop. | Test |')
        self.assertEqual(result.returncode, 1)
        self.assertEqual([i['line'] for i in report['documents'][0]['findings']], [2, 6])

    def test_multiline_inline_code_is_one_literal(self):
        _, report = self.scan('Read `some words\nand more words` now.')
        self.assertEqual(report['documents'][0]['coverage']['counted_words'], 3)

    def test_modes_notes_and_safety_instructions(self):
        text = 'NOTE: ' + ' '.join(['the'] * 20) + '.\n\n<!-- ste:mode descriptive -->\n\n' + ' '.join(['the'] * 25) + '.\n\nCAUTION: ' + ' '.join(['the'] * 20) + '.'
        result, report = self.scan(text)
        self.assertEqual(result.returncode, 1)
        self.assertEqual([i['rule'] for i in report['documents'][0]['findings']], ['STE-5.1'])

    def test_unclosed_markup_and_empty_selection_cannot_pass(self):
        for text in ('Read the file.\n\n```\nhidden', 'Read the file. <!-- hidden'):
            result, report = self.scan(text)
            self.assertEqual(result.returncode, 1)
            self.assertIn('INPUT.MARKUP', [i['rule'] for i in report['documents'][0]['findings']])
        self.doc.write_text('# Heading only\n', encoding='utf-8')
        result = self.command('scan', self.doc, '--mode', 'procedural')
        self.assertEqual(result.returncode, 2)

    def test_unambiguous_contractions_are_script_errors(self):
        result, report = self.scan("Don't start. You’re ready. Read the operator's note.")
        self.assertEqual(result.returncode, 1)
        self.assertEqual([f['rule'] for f in report['documents'][0]['findings']], ['STE-4.2', 'STE-4.2'])
        result, _ = self.scan('Read "don\'t" on the label.')
        self.assertEqual(result.returncode, 0)

    def test_dictionary_candidates_do_not_fail_fixed_checks(self):
        result, report = self.scan('Check the widget.\n\nAsk the operator.')
        self.assertEqual(result.returncode, 0)
        terms = {c['term'].lower(): c for c in report['documents'][0]['vocabulary_candidates']}
        self.assertIn('check', terms)
        self.assertIn('ask', terms)
        self.assertIn('widget', terms)
        self.assertEqual(report['semantic_review'], 'pending')
        lookup = self.command('lookup', 'check', '--format', 'json')
        entries = json.loads(lookup.stdout)['entries']
        self.assertIn(('n', True), {(e['part_of_speech'], e['approved']) for e in entries})
        self.assertIn(('v', False), {(e['part_of_speech'], e['approved']) for e in entries})

    def test_non_ascii_prose_is_not_a_zero_coverage_pass(self):
        result, report = self.scan('检查这个文档。')
        self.assertGreater(report['documents'][0]['coverage']['counted_words'], 0)
        self.assertTrue(report['documents'][0]['vocabulary_candidates'])

    def test_missing_agent_review_is_incomplete(self):
        _, report = self.scan('Remove the cover.')
        result = self.complete(report)
        self.assertEqual(result.returncode, 3, result.stderr)
        self.assertEqual(json.loads(result.stdout)['status'], 'incomplete')

    def test_missing_private_dictionary_has_setup_instructions(self):
        self.doc.write_text('Read the file.', encoding='utf-8')
        result = self.command('scan', self.doc, '--mode', 'procedural', '--dictionary', self.root / 'missing.json')
        self.assertEqual(result.returncode, 2)
        self.assertIn('scripts/build_dictionary.py', result.stderr)
        self.assertNotIn('automatic_passed', result.stdout)

    def test_complete_handoff_and_automatic_errors_cannot_be_erased(self):
        _, report = self.scan('Remove the cover.')
        result = self.complete(report, self.review(report))
        self.assertEqual(result.returncode, 0, result.stderr)
        _, report = self.scan('Remove the cover; stop.')
        result = self.complete(report, self.review(report))
        self.assertEqual(result.returncode, 1)
        self.assertEqual(json.loads(result.stdout)['summary']['automated_errors'], 1)

    def test_semantic_error_has_source_evidence_and_fails_ci(self):
        _, report = self.scan('Check the cover.')
        review = self.review(report)
        doc = review['documents'][0]
        doc['checks']['vocabulary_and_meaning'] = {'status': 'fail', 'reason': 'Check is used as an imperative verb.'}
        doc['findings'] = [{'rule': 'STE-1.2', 'severity': 'error', 'line': 1, 'column': 1, 'message': 'Use an approved verb.',
                            'evidence': 'Check', 'suggestion': 'Examine the cover.'}]
        for d in doc['candidate_decisions']:
            d.update(decision='violation', reason='Imperative verb use is not approved.')
        result = self.complete(report, review)
        self.assertEqual(result.returncode, 1, result.stderr)
        doc['findings'][0]['evidence'] = 'invented text'
        self.assertEqual(self.complete(report, review).returncode, 2)

    def test_unreviewed_candidates_and_missing_groups_are_rejected(self):
        _, report = self.scan('Check the widget.')
        review = self.review(report)
        review['documents'][0]['candidate_decisions'] = []
        self.assertEqual(self.complete(report, review).returncode, 2)
        review = self.review(report)
        review['documents'][0]['checks'].pop('grammar_and_voice')
        self.assertEqual(self.complete(report, review).returncode, 2)

    def test_uncertain_review_and_stale_review_cannot_pass(self):
        _, report = self.scan('Check the cover.')
        review = self.review(report)
        review['documents'][0]['candidate_decisions'][0]['decision'] = 'uncertain'
        self.assertEqual(self.complete(report, review).returncode, 3)
        review = self.review(report)
        review['scan_id'] = 'wrong'
        self.assertEqual(self.complete(report, review).returncode, 2)
        review = self.review(report)
        self.doc.write_text('Read the cover.', encoding='utf-8')
        self.assertEqual(self.complete(report, review).returncode, 2)

    def test_changed_glossary_and_tampered_scan_are_rejected(self):
        glossary = self.glossary([{'term': 'API', 'kind': 'technical_noun', 'category': '19', 'definition': 'Application interface.'}])
        _, report = self.scan('Read the API.', glossary=glossary)
        glossary.write_text('{"terms":[]}', encoding='utf-8')
        self.assertEqual(self.complete(report, self.review(report)).returncode, 2)
        _, report = self.scan('Read the file.')
        report['documents'][0]['findings'] = []
        report['status'] = 'tampered'
        self.assertEqual(self.complete(report, self.review(report)).returncode, 2)

    def test_reports_cannot_overwrite_source_inputs(self):
        self.doc.write_text('Read the file.', encoding='utf-8')
        result = self.command('scan', self.doc, '--mode', 'procedural', '--output', self.doc)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(self.doc.read_text(), 'Read the file.')
        _, report = self.scan('Read the file.')
        result = self.complete(report, self.review(report), output=doc_ci.DEFAULT_DICTIONARY)
        self.assertEqual(result.returncode, 2)


class DictionaryImport(unittest.TestCase):
    def row(self, word, meaning='A meaning', page=1):
        return {'word': word, 'meaning': meaning, 'ste': 'EXAMPLE.', 'nonste': '', 'page': page, 'section_page': 'test'}

    def test_wrapped_headwords_and_comparatives_do_not_merge(self):
        rows = [self.row('DEEP (adj)'), self.row('(DEEPER,', ''), self.row('DEEPEST)', ''), self.row('DEFECTIVE (adj)'),
                self.row('INSTEAD'), self.row('OF (prep)', ''), self.row('MATT (or MATTE)'), self.row('(adj)', '')]
        entries = build_entries(rows)
        self.assertEqual([e['headword'] for e in entries], ['DEEP', 'DEFECTIVE', 'INSTEAD OF', 'MATT (or MATTE)'])
        self.assertTrue(entries[-1]['approved'])
        self.assertEqual(entries[-1]['lookup_terms'], ['MATT', 'MATTE'])
        self.assertIn('DEEPEST', entries[0]['forms'])

    def test_parenthetical_context_has_searchable_aliases(self):
        entries = build_entries([self.row('chance (by chance) (n)'), self.row('provided (that) (conj)')])
        self.assertIn('chance', entries[0]['lookup_terms'])
        self.assertIn('by chance', entries[0]['lookup_terms'])
        self.assertIn('provided that', entries[1]['lookup_terms'])

    def test_forms_and_meaning_come_from_their_own_columns(self):
        rows = [self.row('READ (v),', 'To get information'), self.row('READS,', ''), self.row('READ,', ''), self.row('READ', ''),
                self.row('CONTINUOUSLY', 'In a continuous manner'), self.row('(adv)', '')]
        entries = build_entries(rows)
        self.assertEqual(entries[0]['forms'], ['READ', 'READS'])
        self.assertEqual(entries[1]['headword'], 'CONTINUOUSLY')
        self.assertEqual(entries[1]['meaning_or_alternatives'], 'In a continuous manner')
        line = 'POSSIBLE (adj)         That can occur'
        cut = column_cut(line, 24)
        self.assertEqual(line[cut:].strip(), 'That can occur')


if __name__ == '__main__':
    unittest.main()
