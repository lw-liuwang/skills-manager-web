#!/usr/bin/env python3
"""Build a local, source-linked lexicon from the Issue 9 PDF table columns."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ENTRY = re.compile(r'^(.+?)\s*\((adj|adv|art|conj|n|pron|prep|v)\),?$')


def entry_match(value):
    match = ENTRY.match(value)
    if not match:
        return None
    head = re.sub(r'\bor\b', '', match[1])
    if head.count('(') != head.count(')') or not (head.isupper() or head.islower()):
        return None
    return match


def column_cut(line, expected):
    # PDF body text can shift one character relative to the header. Cut in the gap.
    gaps = list(re.finditer(r' {2,}', line))
    near = [gap for gap in gaps if gap.start() - 3 <= expected <= gap.end() + 3]
    if not near:
        return min(expected, len(line))
    gap = min(near, key=lambda g: max(g.start() - expected, expected - g.end(), 0))
    return min(max(expected, gap.start()), gap.end())


def extract_columns(pdf_path):
    # PDF parsing is only a rebuild dependency. The checker uses the generated JSON.
    from pypdf import PdfReader
    reader = PdfReader(pdf_path)
    rows = []
    for number, page in enumerate(reader.pages, 1):
        text = page.extract_text(extraction_mode='layout')
        page_id = re.search(r'Page (2-1-[A-Z]+\d+)', text)
        if not page_id:
            continue
        lines = text.splitlines()
        header = next((line for line in lines if 'ALTERNATIVES' in line and 'Non-STE example' in line), None)
        if header is None:
            raise ValueError(f'Missing table columns on PDF page {number}')
        second, third, fourth = (header.index(s) for s in ('ALTERNATIVES', 'STE EXAMPLE', 'Non-STE example'))
        for line in lines:
            if not line.strip() or re.search(r'ASD-STE100|Page 2-1-|Part 2 - Dictionary|2025-01-15|Blank Page', line):
                continue
            if line.strip().startswith(('Word', '(part of speech)')):
                continue
            a, b, c = (column_cut(line, x) for x in (second, third, fourth))
            rows.append({'page': number, 'section_page': page_id[1], 'word': line[:a].strip(),
                         'meaning': line[a:b].strip(), 'ste': line[b:c].strip(),
                         'nonste': line[c:].strip()})
    if not rows:
        raise ValueError('No Issue 9 dictionary pages found')
    return rows


def build_entries(rows):
    records = []
    pending = []
    current = None
    forms_open = False
    for index, row in enumerate(rows):
        word = row['word']
        match = entry_match(word)
        if pending:
            combined = ' '.join(r['word'] for r in pending + [row])
            combined_match = entry_match(combined)
            if combined_match:
                match = combined_match
            elif current:
                current['_rows'].extend(pending)
        if match:
            spelling, pos = match.groups()
            # "MATT (or MATTE)" contains a lower-case connector in an approved entry.
            approved = re.sub(r'\bor\b', '', spelling).isupper()
            current = {'headword': spelling, 'part_of_speech': pos, 'approved': approved,
                       '_rows': pending + [row]}
            records.append(current)
            pending = []
            forms_open = approved and pos == 'v' and word.endswith(',')
            continue
        if pending:
            # A headword can occupy more than two lines.
            if word and '(' in ' '.join(r['word'] for r in pending):
                pending.append(row)
                continue
            pending = []
        if forms_open:
            if word and (word.isupper() or word.startswith('(also ')):
                current['_rows'].append(row)
                if not word.endswith(',') and not word.startswith('(also '):
                    forms_open = False
                continue
            forms_open = False
        next_word = rows[index + 1]['word'] if index + 1 < len(rows) else ''
        if word and not word.endswith(',') and next_word and '(' not in word[:1] and not word.startswith(('No other', 'forms.')):
            candidate = entry_match(word + ' ' + next_word)
            if candidate or '(' in word:
                pending = [row]
                continue
        if current:
            current['_rows'].append(row)
    if pending and current:
        current['_rows'].extend(pending)
    for record in records:
        raw = record.pop('_rows')
        pages = sorted({row['page'] for row in raw})
        record['source'] = {'pdf_pages': pages, 'section_page': raw[0].get('section_page')}
        record['meaning_or_alternatives'] = '\n'.join(row['meaning'] for row in raw if row['meaning'])
        record['ste_example'] = '\n'.join(row['ste'] for row in raw if row['ste'])
        record['non_ste_example'] = '\n'.join(row['nonste'] for row in raw if row['nonste'])
        record['forms'] = []
        if record['approved'] and record['part_of_speech'] in ('v', 'adj'):
            # Forms are taken from column one, never guessed from the example column.
            for row in raw:
                value = row['word']
                if entry_match(value) or not value:
                    continue
                if value.isupper() or value.startswith('(also '):
                    record['forms'].extend(re.findall(r'\b[A-Z][A-Z-]*\b', value))
                else:
                    break
            record['forms'] = sorted(set(record['forms']) - {'OR'})
        spelling = record['headword']
        alias = re.fullmatch(r'([A-Z]+) \(or ([A-Z]+)\)', spelling)
        record['lookup_terms'] = [alias[1], alias[2]] if alias else [spelling]
        contextual = re.fullmatch(r'([a-z-]+) \(([^)]+)\)', spelling)
        if contextual:
            inner = contextual[2].strip()
            phrase = contextual[1] + ' ' + inner if inner in ('from', 'that') else inner
            record['lookup_terms'].extend([contextual[1], phrase])
        record['lookup_terms'] = list(dict.fromkeys(record['lookup_terms']))
        record['id'] = f'pdf-{pages[0]}:{spelling}:{record["part_of_speech"]}'
    return records


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pdf', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    try:
        records = build_entries(extract_columns(args.pdf))
        approved = sum(row['approved'] for row in records)
        data = {'schema_version': 1, 'standard': 'ASD-STE100', 'issue': 9, 'date': '2025-01-15',
                'source_url': 'https://zenodo.org/records/23666006', 'pdf_sha256': hashlib.sha256(args.pdf.read_bytes()).hexdigest(),
                'extraction': 'PDF layout columns; source-linked lexical records; contextual review is necessary',
                'entry_counts': {'approved_rows': approved, 'unapproved_rows': len(records) - approved,
                                 'summary_declared_approved': 875, 'summary_declared_unapproved': 1274},
                'coverage': 'Automatically extracted rows. Summary counts and lexical rows use different observed totals; completeness is not certified.',
                'entries': records}
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(f'Wrote {len(records)} dictionary rows, including {approved} approved entries, to {args.output}')
    except (OSError, ValueError, ImportError) as error:
        parser.exit(2, f'{error}\n')


if __name__ == '__main__':
    main()
