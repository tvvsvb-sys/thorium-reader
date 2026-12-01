// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// "Bold word starts" reading aid: emphasises the first part of each word.
// Painted with the CSS Custom Highlight API, so the publication DOM is never modified
// (reading locations, annotations, search and TTS are unaffected) and text-shadow
// does not change glyph advances (no reflow, pagination is unaffected).

export const BOLD_FIXATION_HIGHLIGHT_NAME = "r2-bold-fixation";
const BOLD_FIXATION_STYLE_ID = "r2-bold-fixation-style";

const SKIP_TAGS = new Set([
    "script", "style", "noscript", "code", "pre", "kbd", "samp", "var", "textarea",
    "math", "svg", "rt", "rp", "title", "head",
]);

const WORD_REGEXP = /\p{L}[\p{L}\p{M}'’­]*/gu;
// scripts written without spaces between words
const NO_WORD_SPACING_REGEXP = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

// settings are plain numbers (strings in ReaderConfig): parsed and clamped to sane ranges
const settingNumber = (value: string | undefined, fallback: number, min: number, max: number): number => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// at least one letter in bold, at least one left plain
export const boldFixationLength = (wordLength: number, amount = 0.45): number =>
    Math.max(1, Math.min(wordLength - 1, Math.round(wordLength * amount)));

// Readium's injected UI containers carry r2-/R2_ ids. Not classes: those are also
// set on publication elements (link target, TTS utterance, focus outline...).
const isReadiumInjected = (el: Element): boolean => {
    const id = el.id;
    return !!id && (id.startsWith("r2-") || id.startsWith("R2_"));
};

// stops at <body>: Readium sets its own r2-* classes on the root element
const isSkipped = (textNode: Node, body: HTMLElement): boolean => {
    for (let el = textNode.parentElement; el && el !== body; el = el.parentElement) {
        if (SKIP_TAGS.has(el.localName.toLowerCase()) || isReadiumInjected(el)) {
            return true;
        }
    }
    return false;
};

export function buildBoldFixationRanges(documant: Document, amount?: number): Range[] {
    const ranges: Range[] = [];
    if (!documant.body) {
        return ranges;
    }
    const walker = documant.createTreeWalker(documant.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode as Text;
        const text = node.nodeValue;
        if (!text || isSkipped(node, documant.body)) {
            continue;
        }
        for (const match of text.matchAll(WORD_REGEXP)) {
            const word = match[0];
            if (word.length < 2 || NO_WORD_SPACING_REGEXP.test(word)) {
                continue;
            }
            const range = documant.createRange();
            range.setStart(node, match.index);
            range.setEnd(node, match.index + boldFixationLength(word.length, amount));
            ranges.push(range);
        }
    }
    return ranges;
}

let _boldFixationHighlight: Highlight | undefined;
let _boldFixationHighlightAmount: number | undefined;

export function applyBoldFixation(
    documant: Document,
    settings: { boldFixation?: boolean, boldFixationWeight?: string, boldFixationAmount?: string } | undefined,
) {
    if (!CSS.highlights) {
        return;
    }

    if (!settings?.boldFixation) {
        CSS.highlights.delete(BOLD_FIXATION_HIGHLIGHT_NAME);
        _boldFixationHighlight = undefined;
        documant.getElementById(BOLD_FIXATION_STYLE_ID)?.remove();
        return;
    }

    let style = documant.getElementById(BOLD_FIXATION_STYLE_ID);
    if (!style) {
        style = documant.createElement("style");
        style.setAttribute("id", BOLD_FIXATION_STYLE_ID);
        (documant.head || documant.documentElement).appendChild(style);
    }
    // faux bold that follows the text colour (themes, links), see ::highlight() allowed properties
    const weight = settingNumber(settings.boldFixationWeight, 0.045, 0, 0.08); // em; glyphs smear beyond ~0.06
    const css = `::highlight(${BOLD_FIXATION_HIGHLIGHT_NAME}) { text-shadow: ${weight}em 0 0 currentColor, -${+(weight / 3).toFixed(3)}em 0 0 currentColor; }`;
    if (style.textContent !== css) {
        style.textContent = css;
    }

    const amount = settingNumber(settings.boldFixationAmount, 0.45, 0.1, 0.9);
    if (!_boldFixationHighlight || _boldFixationHighlightAmount !== amount) {
        _boldFixationHighlight = new Highlight();
        for (const range of buildBoldFixationRanges(documant, amount)) {
            _boldFixationHighlight.add(range);
        }
        _boldFixationHighlight.priority = -1; // below annotations, search and TTS highlights
        _boldFixationHighlightAmount = amount;
    }
    CSS.highlights.set(BOLD_FIXATION_HIGHLIGHT_NAME, _boldFixationHighlight);
}

// CSS.highlights.clear() elsewhere must not drop the bold fixation highlight
export function restoreBoldFixationHighlight() {
    if (_boldFixationHighlight && CSS.highlights) {
        CSS.highlights.set(BOLD_FIXATION_HIGHLIGHT_NAME, _boldFixationHighlight);
    }
}
