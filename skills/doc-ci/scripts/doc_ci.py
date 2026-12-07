#!/usr/bin/env python3
"""Repeatable document checks and a content-bound agent review for ASD-STE100."""
import argparse
from bisect import bisect_right
from dataclasses import dataclass
import hashlib
import json
from pathlib import Path
import re
import sys

SCHEMA = 1
RULE_GROUPS = ('scope_and_counting', 'vocabulary_and_meaning', 'grammar_and_voice',
               'instructions_and_conditions', 'clarity_and_consistency')
DEFAULT_DICTIONARY = Path(__file__).resolve().parent.parent / 'assets/dictionary.json'
WORD = re.compile(r"[^\W_]+(?:[-'’./][^\W_]+)*", re.UNICODE)
UNITS = ('degrees Celsius', 'degrees Fahrenheit', 'kilograms', 'kilometers', 'millimeters',
         'centimeters', 'milliliters', 'milligrams', 'kilohertz', 'megahertz', 'kilopascals',
         'amperes', 'seconds', 'minutes', 'liters', 'metres', 'meters', 'inches', 'ohms',
         'hours', 'knots', 'volts', 'watts', 'pounds', '°C', '°F', 'mA', 'kPa', 'MPa',
         'MHz', 'kHz', 'Hz', 'kg', 'mg', 'km', 'cm', 'mm', 'mL', 'ml', 'ms', 'rpm',
         'psi', 'mph', 'min', 'sec', 'ft', 'in', 'lb', 'Pa', 'A', 'V', 'W', 'L', 'm', 's', 'g', 'Ω')
CONTRACTION = re.compile(r"\b(?:don|doesn|didn|isn|aren|wasn|weren|hasn|haven|hadn|can|couldn|mustn|needn|shouldn|wouldn|won|shan)['’]t\b|\b(?:I|you|we|they|he|she|it)['’](?:m|re|ve|ll|d)\b", re.I)
NUMBER_UNIT = re.compile(r'\b\d+(?:[.,]\d+)*\s+(?:' + '|'.join(re.escape(u) for u in UNITS) + r')(?!\w)')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def canonical(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode('utf-8')


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def blank(text):
    return ''.join('\n' if c == '\n' else ' ' for c in text)


def hide(view, start, end, atom=False):
    view[start:end] = blank(''.join(view[start:end]))
    if atom and start < end:
        view[start] = 'X'


def locations(text):
    return [0] + [m.end() for m in re.finditer('\n', text)]


def point(offsets, offset):
    line = bisect_right(offsets, offset)
    return line, offset - offsets[line - 1] + 1


def finding(rule, message, offset, offsets, **extra):
    line, column = point(offsets, offset)
    return {'rule': rule, 'severity': 'error', 'line': line, 'column': column, 'message': message, **extra}


def phrase_spans(text, terms):
    for term in sorted(terms, key=lambda t: (-len(t), t)):
        pattern = r'(?<!\w)' + r'\s+'.join(re.escape(w) for w in term.split()) + r'(?!\w)'
        yield from ((m.start(), m.end(), term) for m in re.finditer(pattern, text, re.I))


def inline_views(text):
    """Keep character offsets, while excluding literal code, destinations and quotations."""
    view = list(text)
    # Matching delimiter lengths matter for code spans containing literal backticks.
    for match in re.finditer(r'(`+)(?!`)(.*?)(?<!`)\1(?!`)', text, re.S):
        hide(view, match.start(), match.end(), atom=True)
    visible = ''.join(view)
    for match in re.finditer(r'!?\[([^\]\n]*)\]\([^\n]*?\)|https?://[^\s<>]+', visible):
        if match[1] is not None:
            # Only link labels are prose. Destinations and Markdown punctuation are not.
            hide(view, match.start(), match.start(1))
            hide(view, match.end(1), match.end())
            if visible[match.start()] == '!':
                hide(view, match.start(), match.end())
        else:
            end = match.end()
            while end > match.start() and visible[end - 1] in '.,!?':
                end -= 1
            hide(view, match.start(), end, atom=True)
    for match in re.finditer(r'<[^>\n]+>', ''.join(view)):
        hide(view, match.start(), match.end())
    quoted = re.compile(r'“[^”]*”|"[^"\n]*"|‘[^’]*’|(?<!\w)\'[^\'\n]+\'(?!\w)')
    for match in quoted.finditer(''.join(view)):
        hide(view, match.start(), match.end(), atom=True)
    # Emphasis, escaping, and strikethrough do not introduce words.
    for index, char in enumerate(view):
        if char in '*_~\\':
            view[index] = ' '
    return ''.join(view)


@dataclass
class Block:
    start: int
    text: str
    mode: str


def markdown_blocks(text, mode):
    offsets = locations(text)
    issues = []
    view = list(text)
    # Literal examples must not introduce HTML comments or STE directives.
    comment_input = list(text)
    literal_fence = None
    at = 0
    for raw_line in text.splitlines(keepends=True):
        mark = re.match(r'^\s*(`{3,}|~{3,})(.*)$', raw_line.rstrip('\r\n'))
        if literal_fence:
            hide(comment_input, at, at + len(raw_line))
            if mark and mark[1][0] == literal_fence[0] and len(mark[1]) >= len(literal_fence) and not mark[2].strip():
                literal_fence = None
        elif mark:
            literal_fence = mark[1]
            hide(comment_input, at, at + len(raw_line))
        at += len(raw_line)
    for code in re.finditer(r'(`+)(?!`)(.*?)(?<!`)\1(?!`)', ''.join(comment_input), re.S):
        hide(comment_input, code.start(), code.end())
    comments = list(re.finditer(r'<!--[\s\S]*?(?:-->|\Z)', ''.join(comment_input)))
    modes = {}
    for comment in comments:
        if not comment[0].endswith('-->'):
            issues.append(finding('INPUT.MARKUP', 'Unclosed HTML comment hides document text.', comment.start(), offsets))
        directive = re.fullmatch(r'<!--\s*ste:mode\s+(procedural|descriptive)\s*-->', comment[0])
        if directive:
            modes[point(offsets, comment.start())[0]] = directive[1]
        elif re.match(r'<!--\s*ste:', comment[0]):
            issues.append(finding('INPUT.DIRECTIVE', 'Unknown STE directive.', comment.start(), offsets))
        hide(view, comment.start(), comment.end())
    clean = ''.join(view)
    lines = clean.splitlines(keepends=True)
    blocks = []
    pending = []
    pending_start = 0
    is_item = False
    current_mode = mode
    fence = None
    fence_offset = 0
    frontmatter = bool(lines and lines[0].lstrip('\ufeff').strip() == '---')
    frontmatter_closed = not frontmatter
    skip_lines = set()
    # Setext headings are metadata, just like ATX headings.
    for i in range(1, len(lines)):
        if re.fullmatch(r'\s*(?:=+|-+)\s*', lines[i]) and lines[i - 1].strip() and not re.match(r'^\s*[-*+]\s', lines[i - 1]):
            skip_lines.update((i - 1, i))

    def flush():
        nonlocal pending, is_item
        if pending and ''.join(pending).strip():
            body = inline_views(''.join(pending))
            effective_mode = current_mode
            if re.match(r'^\s*NOTES?:', body, re.I):
                effective_mode = 'descriptive'
            elif re.match(r'^\s*(?:WARNING|CAUTION):', body, re.I):
                effective_mode = 'procedural'
            blocks.append(Block(pending_start, body, effective_mode))
        pending = []
        is_item = False

    position = 0
    for i, line in enumerate(lines):
        if frontmatter and not frontmatter_closed:
            if i and line.strip() in ('---', '...'):
                frontmatter_closed = True
            position += len(line)
            continue
        # Comment directives inside literal code do not change a document's mode.
        marker = re.match(r'^\s*(`{3,}|~{3,})(.*)$', line.rstrip('\r\n'))
        if fence:
            if marker and marker[1][0] == fence[0] and len(marker[1]) >= len(fence) and not marker[2].strip():
                fence = None
            position += len(line)
            continue
        if marker:
            flush()
            fence, fence_offset = marker[1], position
            position += len(line)
            continue
        if i + 1 in modes:
            flush()
            current_mode = modes[i + 1]
        item = re.match(r'^(?:\s*>\s*)*\s*(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?', line)
        if not line.strip() or i in skip_lines or re.match(r'^\s{0,3}#{1,6}\s', line) or re.fullmatch(r'\s*(?:[-*_]\s*){3,}', line):
            flush()
            position += len(line)
            continue
        if (line.startswith('    ') or line.startswith('\t')) and not item and not is_item:
            flush()
            position += len(line)
            continue
        if item:
            flush()
            line = blank(line[:item.end()]) + line[item.end():]
            is_item = True
        else:
            quote = re.match(r'^\s{0,3}(?:>\s*)+', line)
            if quote:
                line = blank(line[:quote.end()]) + line[quote.end():]
        cooked = inline_views(line)
        if '|' in cooked:
            flush()
            if re.fullmatch(r'[\s|:-]+', cooked):
                position += len(line)
                continue
            start = 0
            for separator in list(re.finditer(r'\|', cooked)) + [None]:
                end = separator.start() if separator else len(cooked)
                if cooked[start:end].strip():
                    blocks.append(Block(position + start, cooked[start:end], current_mode))
                start = end + 1
            position += len(line)
            continue
        if not pending:
            pending_start = position
        pending.append(cooked)
        position += len(line)
    flush()
    if fence:
        issues.append(finding('INPUT.MARKUP', 'Unclosed fenced code block hides document text.', fence_offset, offsets))
    if not frontmatter_closed:
        issues.append(finding('INPUT.MARKUP', 'Unclosed YAML frontmatter hides document text.', 0, offsets))
    return blocks, issues


def counting_view(text, glossary):
    view = list(text)
    stack = []
    for i, char in enumerate(text):
        if char == '(':
            stack.append(i)
        elif char == ')' and stack:
            start = stack.pop()
            if not stack:
                hide(view, start, i + 1, atom=True)
    for regex in (NUMBER_UNIT, re.compile(r'\bNo\.\s*\d+[\w-]*', re.I),
                  re.compile(r'\b(?:[A-Za-z]\.){2,}')):
        for match in regex.finditer(''.join(view)):
            hide(view, match.start(), match.end(), atom=True)
    names = [item['term'] for item in glossary if item['kind'] in ('proper_noun', 'title')]
    for start, end, _ in phrase_spans(''.join(view), names):
        hide(view, start, end, atom=True)
    return ''.join(view)


def load_dictionary(path):
    if not path.is_file():
        raise ValueError(f'Dictionary not found: {path}. Build a local dictionary with scripts/build_dictionary.py or supply --dictionary. See references/check-contract.md.')
    data = read_json(path)
    if not isinstance(data, dict) or data.get('schema_version') != 1 or not isinstance(data.get('entries'), list) or not data['entries']:
        raise ValueError('Invalid dictionary schema')
    index = {}
    for entry in data['entries']:
        if (not isinstance(entry, dict) or not isinstance(entry.get('approved'), bool)
                or entry.get('part_of_speech') not in ('n', 'v', 'adj', 'adv', 'art', 'prep', 'pron', 'conj')
                or not isinstance(entry.get('id'), str) or not isinstance(entry.get('lookup_terms'), list)
                or not all(isinstance(t, str) and t for t in entry['lookup_terms'])):
            raise ValueError('Invalid dictionary entry')
        for term in entry['lookup_terms'] + entry.get('forms', []):
            bucket = index.setdefault(term.casefold(), [])
            if all(existing['id'] != entry['id'] for existing in bucket):
                bucket.append(entry)
    return data, index


def load_glossary(path):
    if path is None:
        return []
    data = read_json(path)
    if not isinstance(data, dict) or not isinstance(data.get('terms'), list):
        raise ValueError('A glossary must contain a terms array')
    seen = set()
    for term in data['terms']:
        if (not isinstance(term, dict) or not isinstance(term.get('term'), str) or not term['term'].strip()
                or term.get('kind') not in ('technical_noun', 'technical_verb', 'proper_noun', 'title')
                or not isinstance(term.get('definition'), str) or not term['definition'].strip()):
            raise ValueError('Each glossary term needs a term, kind, and definition')
        if term['kind'].startswith('technical_') and not isinstance(term.get('category'), str):
            raise ValueError('A technical term needs an applicable STE category')
        if term['term'].casefold() in seen:
            raise ValueError('Duplicate glossary term')
        seen.add(term['term'].casefold())
    return data['terms']


def dictionary_matches(term, index):
    matches = list(index.get(term.casefold(), []))
    if matches:
        return matches
    # Possible noun plurals are review aids, not invented verb approvals.
    bases = []
    if term.endswith('ies'):
        bases.append(term[:-3] + 'y')
    if term.endswith('es'):
        bases.append(term[:-2])
    if term.endswith('s'):
        bases.append(term[:-1])
    for base in bases:
        matches.extend(e for e in index.get(base.casefold(), []) if e['approved'] and e['part_of_speech'] == 'n')
    return matches


def analyze(path, mode, glossary, index):
    raw = path.read_bytes()
    text = raw.decode('utf-8-sig')
    offsets = locations(text)
    blocks, findings = markdown_blocks(text, mode)
    candidates = {}
    words_checked = sentences_checked = 0
    sentence_metrics = []
    dictionary_phrases = [term for term, entries in index.items() if ' ' in term and re.fullmatch(r'[\w -]+', term)
                          and any(e['approved'] for e in entries)]
    for block in blocks:
        for match in re.finditer(';', block.text):
            findings.append(finding('STE-8.1', 'A semicolon is not permitted in prose.', block.start + match.start(), offsets))
        for match in CONTRACTION.finditer(block.text):
            findings.append(finding('STE-4.2', 'Use the full form of this contraction.', block.start + match.start(), offsets))
        counter = counting_view(block.text, glossary)
        sentences = []
        start = 0
        for match in re.finditer(r'[.!?]+(?=\s|$)', counter):
            sentences.append((start, match.end()))
            start = match.end()
        if counter[start:].strip():
            sentences.append((start, len(counter)))
        count = 0
        for start, end in sentences:
            tokens = list(WORD.finditer(counter, start, end))
            if not tokens:
                continue
            count += 1
            words_checked += len(tokens)
            limit = 20 if block.mode == 'procedural' else 25
            line, column = point(offsets, block.start + tokens[0].start())
            sentence_metrics.append({'line': line, 'column': column, 'word_count': len(tokens),
                                     'mode': block.mode, 'limit': limit})
            if len(tokens) > limit:
                findings.append(finding('STE-5.1' if block.mode == 'procedural' else 'STE-6.3',
                                        f'{len(tokens)} words exceed the {limit}-word {block.mode} limit.',
                                        block.start + tokens[0].start(), offsets, word_count=len(tokens), limit=limit))
        sentences_checked += count
        if block.mode == 'descriptive' and count > 6:
            first = re.search(r'\S', block.text)
            findings.append(finding('STE-6.6', f'{count} sentences exceed the six-sentence paragraph limit.',
                                    block.start + first.start(), offsets, sentence_count=count, limit=6))
        lexical = list(block.text)
        for start, end, _ in phrase_spans(block.text, [t['term'] for t in glossary] + dictionary_phrases):
            hide(lexical, start, end)
        for token in WORD.finditer(''.join(lexical)):
            value = token[0]
            # X marks a literal span. Numbers and identifiers are not ordinary vocabulary.
            if value == 'X' or not value.isalpha():
                continue
            entries = dictionary_matches(value, index)
            if entries and all(e['approved'] for e in entries):
                continue
            line, column = point(offsets, block.start + token.start())
            key = value.casefold()
            if key not in candidates:
                candidates[key] = {'id': digest((str(path) + '\0' + key).encode())[:16], 'term': value,
                                   'rule': 'STE-1.2' if any(e['approved'] for e in entries) else 'STE-1.1',
                                   'kind': 'not_in_dictionary' if not entries else 'dictionary_context',
                                   'entry_ids': sorted({e['id'] for e in entries}), 'occurrences': []}
            candidates[key]['occurrences'].append({'line': line, 'column': column})
    return {'path': str(path), 'sha256': digest(raw), 'mode': mode, 'findings': findings,
            'vocabulary_candidates': list(candidates.values()), 'sentence_metrics': sentence_metrics,
            'coverage': {'prose_blocks': len(blocks), 'sentences': sentences_checked, 'counted_words': words_checked}}


def input_paths(arguments):
    result = set()
    for name in arguments:
        path = Path(name).resolve(strict=True)
        if path.is_dir():
            result.update(p.resolve() for p in path.rglob('*') if p.is_file() and p.suffix.lower() in ('.md', '.txt'))
        elif path.suffix.lower() in ('.md', '.txt'):
            result.add(path)
        else:
            raise ValueError(f'Expected a UTF-8 .md or .txt file: {path}')
    if not result:
        raise ValueError('No Markdown or text documents selected')
    return sorted(result)


def scan(args):
    dictionary, index = load_dictionary(args.dictionary)
    glossary = load_glossary(args.glossary)
    paths = input_paths(args.paths)
    documents = [analyze(path, args.mode, glossary, index) for path in paths]
    if not any(d['coverage']['counted_words'] for d in documents):
        raise ValueError('No prose was selected; cannot report a document check as passed')
    errors = sum(len(d['findings']) for d in documents)
    report = {'schema_version': SCHEMA, 'stage': 'scan', 'status': 'automatic_failed' if errors else 'automatic_passed',
              'semantic_review': 'pending', 'standard': 'ASD-STE100 Issue 9', 'documents': documents,
              'configuration': {'default_mode': args.mode, 'dictionary_path': str(args.dictionary.resolve()),
                                'dictionary_sha256': digest(args.dictionary.read_bytes()),
                                'glossary_path': str(args.glossary.resolve()) if args.glossary else None,
                                'glossary_sha256': digest(args.glossary.read_bytes()) if args.glossary else None,
                                'engine_sha256': digest(Path(__file__).read_bytes())},
              'summary': {'errors': errors, 'vocabulary_candidates': sum(len(d['vocabulary_candidates']) for d in documents)},
              'scope': 'Configured word counts, paragraph length and semicolons. Contextual STE review is mandatory.'}
    report['scan_id'] = digest(canonical(report))
    return report, 1 if errors else 0


def validate_review(review, report):
    if not isinstance(review, dict) or review.get('schema_version') != SCHEMA or review.get('scan_id') != report['scan_id']:
        raise ValueError('Agent review does not match this scan')
    docs = review.get('documents')
    if not isinstance(docs, list):
        raise ValueError('Agent review needs a documents array')
    wanted = {doc['path']: doc for doc in report['documents']}
    if len(docs) != len(wanted) or {d.get('path') for d in docs if isinstance(d, dict)} != set(wanted):
        raise ValueError('Agent review must cover exactly the selected documents')
    blocked = False
    errors = 0
    for doc in docs:
        source = wanted[doc['path']]
        if doc.get('sha256') != source['sha256']:
            raise ValueError(f'Agent review has a stale document hash: {doc["path"]}')
        checks = doc.get('checks')
        if not isinstance(checks, dict) or set(checks) != set(RULE_GROUPS):
            raise ValueError(f'Agent review needs all five rule groups: {doc["path"]}')
        for check in checks.values():
            if (not isinstance(check, dict) or check.get('status') not in ('pass', 'fail', 'not_applicable', 'blocked')
                    or not isinstance(check.get('reason'), str) or not check['reason'].strip()):
                raise ValueError('Each semantic check needs a status and a reason from the document')
            blocked |= check['status'] == 'blocked'
        decisions = doc.get('candidate_decisions')
        expected = {c['id'] for c in source['vocabulary_candidates']}
        if not isinstance(decisions, list) or len(decisions) != len(expected) or {d.get('id') for d in decisions if isinstance(d, dict)} != expected:
            raise ValueError('Agent review must resolve every vocabulary candidate exactly once')
        violations = False
        for decision in decisions:
            if (decision.get('decision') not in ('accepted', 'violation', 'uncertain')
                    or not isinstance(decision.get('reason'), str) or not decision['reason'].strip()):
                raise ValueError('Each vocabulary decision needs a supported result and reason')
            blocked |= decision['decision'] == 'uncertain'
            violations |= decision['decision'] == 'violation'
        findings = doc.get('findings')
        if not isinstance(findings, list):
            raise ValueError('Agent review needs a findings array, including when it is empty')
        lines = Path(doc['path']).read_text(encoding='utf-8-sig').splitlines()
        doc_errors = 0
        for item in findings:
            if not isinstance(item, dict) or item.get('severity') not in ('error', 'warning'):
                raise ValueError('A semantic finding needs error or warning severity')
            for key in ('rule', 'message', 'evidence', 'suggestion'):
                if not isinstance(item.get(key), str) or not item[key].strip():
                    raise ValueError(f'A semantic finding needs {key}')
            if not re.fullmatch(r'(?:STE-[1-9]\.[1-9][0-9]?|DOC\.SCOPE)', item['rule']):
                raise ValueError('A semantic finding needs a STE rule ID or DOC.SCOPE')
            line, column = item.get('line'), item.get('column')
            if (type(line) is not int or not 1 <= line <= len(lines) or type(column) is not int
                    or not 1 <= column <= len(lines[line - 1]) + 1 or not lines[line - 1].startswith(item['evidence'], column - 1)):
                raise ValueError('Finding location and verbatim evidence must match the source document')
            doc_errors += item['severity'] == 'error'
        if (violations or any(c['status'] == 'fail' for c in checks.values())) and not doc_errors:
            raise ValueError('A semantic failure needs an error finding with source evidence')
        if doc_errors and not any(c['status'] == 'fail' for c in checks.values()):
            raise ValueError('An error finding needs a failed semantic rule group')
        errors += doc_errors
    return errors, blocked


def complete(args):
    report = read_json(args.report)
    if not isinstance(report, dict) or report.get('schema_version') != SCHEMA or report.get('stage') != 'scan':
        raise ValueError('Expected a scan report')
    scan_id = report.get('scan_id')
    if digest(canonical({k: v for k, v in report.items() if k != 'scan_id'})) != scan_id:
        raise ValueError('Scan report was modified; rescan the documents')
    config = report['configuration']
    for doc in report['documents']:
        if digest(Path(doc['path']).read_bytes()) != doc['sha256']:
            raise ValueError(f'Document changed after scan: {doc["path"]}')
    for kind in ('dictionary', 'glossary'):
        if config[f'{kind}_path'] and digest(Path(config[f'{kind}_path']).read_bytes()) != config[f'{kind}_sha256']:
            raise ValueError(f'{kind.title()} changed after scan; rescan the documents')
    if config['engine_sha256'] != digest(Path(__file__).read_bytes()):
        raise ValueError('Checker changed after scan; rescan the documents')
    semantic_errors, blocked = 0, True
    review = None
    if args.review:
        review = read_json(args.review)
        semantic_errors, blocked = validate_review(review, report)
    automated_errors = sum(len(d['findings']) for d in report['documents'])
    errors = automated_errors + semantic_errors
    status = 'failed' if errors else 'incomplete' if blocked else 'passed'
    result = {'schema_version': SCHEMA, 'stage': 'complete', 'status': status, 'scan_id': scan_id,
              'automated_report': report, 'agent_review': review,
              'semantic_review': 'missing' if review is None else 'blocked' if blocked else 'completed',
              'summary': {'automated_errors': automated_errors, 'semantic_errors': semantic_errors},
              'scope': 'Passed means the configured script checks and recorded agent review passed. It is not a STE certification.'}
    return result, 1 if errors else 3 if blocked else 0


def write_report(report, args):
    if args.output:
        protected = {Path(__file__).resolve(), DEFAULT_DICTIONARY.resolve()}
        if args.command == 'scan':
            protected.update(Path(d['path']) for d in report['documents'])
            protected.add(args.dictionary.resolve())
            if args.glossary:
                protected.add(args.glossary.resolve())
        elif args.command == 'complete':
            config = report['automated_report']['configuration']
            protected.update(Path(config[k]) for k in ('dictionary_path', 'glossary_path') if config[k])
            protected.update(Path(d['path']) for d in report['automated_report']['documents'])
            protected.add(args.report.resolve())
            if args.review:
                protected.add(args.review.resolve())
        if hasattr(args, 'dictionary'):
            protected.add(args.dictionary.resolve())
        if args.output.resolve() in protected:
            raise ValueError('Report output must not overwrite an input, dictionary, checker, or review')
        args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    if args.format == 'json':
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return
    print(f'{report["stage"]}: {report["status"]}')
    if report['stage'] == 'lookup':
        for entry in report['entries']:
            print(f'{entry["headword"]} ({entry["part_of_speech"]}): {"approved" if entry["approved"] else "not approved"}')
            print(entry['meaning_or_alternatives'])
            print('Source PDF pages:', ', '.join(map(str, entry['source']['pdf_pages'])))
        return
    scan_report = report if report['stage'] == 'scan' else report['automated_report']
    for doc in scan_report['documents']:
        for item in doc['findings']:
            print(f'{doc["path"]}:{item["line"]}:{item["column"]}: error {item["rule"]}: {item["message"]}')
        if doc['vocabulary_candidates']:
            state = 'reviewed' if report.get('semantic_review') == 'completed' else 'need contextual review'
            print(f'{doc["path"]}: {len(doc["vocabulary_candidates"])} vocabulary candidates {state}.')
    if report['stage'] == 'complete' and report['agent_review']:
        for doc in report['agent_review']['documents']:
            for item in doc['findings']:
                print(f'{doc["path"]}:{item["line"]}:{item["column"]}: {item["severity"]} {item["rule"]}: {item["message"]}')
    print('Agent review:', report.get('semantic_review', 'pending'))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    scanning = commands.add_parser('scan', help='Do fixed checks and collect vocabulary candidates')
    scanning.add_argument('paths', nargs='+')
    scanning.add_argument('--mode', required=True, choices=('procedural', 'descriptive'))
    scanning.add_argument('--dictionary', type=Path, default=DEFAULT_DICTIONARY)
    scanning.add_argument('--glossary', type=Path)
    finishing = commands.add_parser('complete', help='Combine fixed checks with a content-bound agent review')
    finishing.add_argument('report', type=Path)
    finishing.add_argument('--review', type=Path)
    lookup = commands.add_parser('lookup', help='Read exact dictionary entries and their source pages')
    lookup.add_argument('term')
    lookup.add_argument('--dictionary', type=Path, default=DEFAULT_DICTIONARY)
    for command in (scanning, finishing, lookup):
        command.add_argument('--format', choices=('text', 'json'), default='text')
        command.add_argument('--output', type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == 'scan':
            report, code = scan(args)
        elif args.command == 'complete':
            report, code = complete(args)
        else:
            _, index = load_dictionary(args.dictionary)
            entries = dictionary_matches(args.term, index)
            report = {'schema_version': SCHEMA, 'stage': 'lookup', 'status': 'found' if entries else 'not_found',
                      'entries': entries}
            code = 0
        write_report(report, args)
        return code
    except (OSError, ValueError, TypeError, KeyError, UnicodeError) as error:
        print(f'doc-ci: {error}', file=sys.stderr)
        return 2


if __name__ == '__main__':
    sys.exit(main())
