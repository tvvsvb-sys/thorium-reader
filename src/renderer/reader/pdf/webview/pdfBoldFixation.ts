// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// "Bold word starts" for PDFs (EPUB counterpart: r2-navigator-js .../renderer/webview/bold-fixation.ts).
//
// pdf.js paints each page into a canvas and lays an invisible text layer on top. The text layer is used
// only for geometry (where each word starts); the page pixels inside those boxes are redrawn onto the
// canvas shifted by a fraction of the font size, keeping the darker (dark text) or lighter (light text)
// pixel. This thickens the real glyphs in any font and colour. The text layer and the PDF are never
// modified, so search, copy and highlights are unaffected. Every pdf.js render creates a new canvas,
// so each canvas is processed once; a settings change triggers a refresh (new canvases).

import { IPdfBoldFixationSettings } from "../common/pdfReader.type";

const WORD_REGEXP = /\p{L}[\p{L}\p{M}'’­]*/gu;
const NO_WORD_SPACING_REGEXP = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;

// same formula as the EPUB reader: at least one letter in bold, at least one left plain
const boldLength = (wordLength: number, amount: number) =>
    Math.max(1, Math.min(wordLength - 1, Math.round(wordLength * amount)));

const settingNumber = (value: string | undefined, fallback: number, min: number, max: number) => {
    const n = parseFloat(value);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

// light background (dark text) when the average luminance of the text line is high
const isLightBackground = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) => {
    const data = ctx.getImageData(x, y, w, h).data;
    let sum = 0;
    let n = 0;
    for (let i = 0; i < data.length; i += 16) { // every 4th pixel is plenty
        sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        n++;
    }
    return n === 0 || sum / n >= 128;
};

export function createPdfBoldFixation(getPdfViewerApplication: () => any) {
    let enabled = false;
    let weight = 0.045;
    let amount = 0.45;
    const processed = new WeakSet<HTMLCanvasElement>();

    // text geometry is only usable once the text layer is laid out (pdf.js hides it during a redraw)
    const textLayerReady = (textLayerDiv: HTMLElement | undefined) => {
        const span = textLayerDiv?.querySelector("span[role=presentation]");
        return !!span && span.getBoundingClientRect().width > 0;
    };

    const thicken = (canvas: HTMLCanvasElement | null | undefined, textLayerDiv: HTMLElement | null | undefined) => {
        if (!enabled || !canvas || !textLayerDiv || processed.has(canvas) || !canvas.isConnected) {
            return;
        }
        const canvasRect = canvas.getBoundingClientRect();
        if (!canvasRect.width || !canvasRect.height || !textLayerReady(textLayerDiv)) {
            return;
        }
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            return;
        }
        processed.add(canvas);
        const sx = canvas.width / canvasRect.width;
        const sy = canvas.height / canvasRect.height;
        const clampX = (v: number) => Math.max(0, Math.min(canvas.width, v));
        const clampY = (v: number) => Math.max(0, Math.min(canvas.height, v));

        const walker = document.createTreeWalker(textLayerDiv, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const node = walker.currentNode as Text;
            const text = node.nodeValue;
            const span = node.parentElement;
            if (!text || !span || !/\p{L}/u.test(text)) {
                continue;
            }
            const lineRect = span.getBoundingClientRect();
            const lx = clampX((lineRect.left - canvasRect.left) * sx);
            const ly = clampY((lineRect.top - canvasRect.top) * sy);
            const lw = clampX((lineRect.right - canvasRect.left) * sx) - lx;
            const lh = clampY((lineRect.bottom - canvasRect.top) * sy) - ly;
            if (lw < 1 || lh < 1) {
                continue; // off this canvas (e.g. outside a zoomed detail tile)
            }
            const shift = Math.max(0.5, weight * lineRect.height * sx); // canvas pixels
            ctx.save();
            ctx.globalCompositeOperation = isLightBackground(ctx, lx, ly, lw, lh) ? "darken" : "lighten";
            for (const match of text.matchAll(WORD_REGEXP)) {
                const word = match[0];
                if (word.length < 2 || NO_WORD_SPACING_REGEXP.test(word)) {
                    continue;
                }
                const range = document.createRange();
                range.setStart(node, match.index);
                range.setEnd(node, match.index + boldLength(word.length, amount));
                for (const r of Array.from(range.getClientRects())) {
                    const x = clampX((r.left - canvasRect.left) * sx);
                    const y = clampY((r.top - canvasRect.top) * sy);
                    const w = clampX((r.right - canvasRect.left) * sx) - x;
                    const h = clampY((r.bottom - canvasRect.top) * sy) - y;
                    if (w < 1 || h < 1) {
                        continue;
                    }
                    // same two offsets as the EPUB text-shadow: +shift and -shift/3
                    ctx.drawImage(canvas, x, y, w, h, x + shift, y, w, h);
                    ctx.drawImage(canvas, x, y, w, h, x - shift / 3, y, w, h);
                }
            }
            ctx.restore();
        }
    };

    // pdf.js may dispatch "pagerendered" before the new canvas is placed in the page,
    // and while the text layer is still hidden: retry for a few frames
    const MAX_FRAMES = 60;
    const onPageView = (pageView: any, frame = 0) => {
        if (!enabled || !pageView || ((pageView.rotation ?? 0) + (pageView.pdfPageRotate ?? 0)) % 360 !== 0) {
            return; // rotated pages: the text layer / canvas mapping is not axis-aligned
        }
        const textLayerDiv: HTMLElement | undefined = pageView.textLayer?.div;
        const canvases: Array<HTMLCanvasElement | undefined> = [pageView.canvas, pageView.detailView?.canvas];
        let pending = false;
        for (const canvas of canvases) {
            if (canvas && !processed.has(canvas)) {
                if (canvas.isConnected && canvas.getBoundingClientRect().width && textLayerReady(textLayerDiv)) {
                    thicken(canvas, textLayerDiv);
                } else {
                    pending = true;
                }
            }
        }
        if (pending && frame < MAX_FRAMES) {
            requestAnimationFrame(() => onPageView(pageView, frame + 1));
        }
    };

    return {
        // pdf.js "pagerendered" and "textlayerrendered" events
        onRendered: (evt: { source?: any }) => onPageView(evt?.source),

        setSettings: (settings: IPdfBoldFixationSettings) => {
            const next = {
                enabled: !!settings?.enabled,
                weight: settingNumber(settings?.weight, 0.045, 0, 0.08),
                amount: settingNumber(settings?.amount, 0.45, 0.1, 0.9),
            };
            if (next.enabled === enabled && (!enabled || (next.weight === weight && next.amount === amount))) {
                return;
            }
            enabled = next.enabled;
            weight = next.weight;
            amount = next.amount;
            getPdfViewerApplication()?.pdfViewer?.refresh(); // redraw pages: fresh canvases, re-thickened if enabled
        },
    };
}
