// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

// Small offline dictionary card shown when a single word is selected in the publication.
// Sits above the footer; moves to the top when it would cover the selected word.

import * as React from "react";
import { useSelector } from "react-redux";

import { IReaderRootState } from "readium-desktop/common/redux/states/renderer/readerRootState";
import { useReaderConfig } from "readium-desktop/renderer/common/hooks/useReaderConfig";
import { useTranslator } from "readium-desktop/renderer/common/hooks/useTranslator";
import { IDictionaryResult, lookupWord, TPartOfSpeech } from "readium-desktop/renderer/reader/dictionary/dictionary";
import { normalizeWord } from "readium-desktop/renderer/reader/dictionary/morphy";

// Escape is routed by Reader.tsx (the keyboard registry runs the first matching listener only)
export const DICTIONARY_POPUP_CLOSE_EVENT = "thorium-dictionary-popup-close";

const EDGE_OFFSET = 70; // clears the reader header / footer
const GAP = 8;
const MAX_SENSES_SHOWN = 3;

interface IRect { top: number; bottom: number; left: number; right: number }

// on-screen position of the current selection, asked from the publication webview(s)
const getSelectionRect = async (): Promise<IRect | undefined> => {
    for (const webview of Array.from(document.querySelectorAll("webview")) as Electron.WebviewTag[]) {
        try {
            const r = await webview.executeJavaScript(
                "(() => { const s = window.getSelection(); if (!s || s.isCollapsed || !s.rangeCount) return null;" +
                " const b = s.getRangeAt(0).getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; })()");
            if (r) {
                const o = webview.getBoundingClientRect();
                return { top: o.top + r.top, bottom: o.top + r.bottom, left: o.left + r.left, right: o.left + r.right };
            }
        } catch (_e) {
            // webview not ready: try the next one
        }
    }
    return undefined;
};

export const DictionaryPopup: React.FC = () => {
    const [__] = useTranslator();
    const enabled = useReaderConfig("dictionaryPopup");
    const selectedText = useSelector((state: IReaderRootState) => state.reader.locator?.selectionInfo?.cleanText);
    // identifies the selection itself, so the same word selected elsewhere re-positions the card
    const selectionKey = useSelector((state: IReaderRootState) => {
        const r = state.reader.locator?.selectionInfo?.rangeInfo;
        return r ? `${r.startContainerElementCssSelector}|${r.startContainerChildTextNodeIndex}|${r.startOffset}` : "";
    });
    const [shown, setShown] = React.useState<{ word: string, results: IDictionaryResult[], rect?: IRect } | undefined>(undefined);
    const [placement, setPlacement] = React.useState<"bottom" | "top">("bottom");
    const cardRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        if (!enabled || !normalizeWord(selectedText)) {
            setShown(undefined);
            return undefined;
        }
        let cancelled = false;
        void (async () => {
            const [found, rect] = await Promise.all([lookupWord(selectedText).catch((): undefined => undefined), getSelectionRect()]);
            if (!cancelled) {
                setShown(found ? { ...found, rect } : undefined);
            }
        })();
        return () => { cancelled = true; };
    }, [enabled, selectedText, selectionKey]);

    // never cover the selected word: bottom by default, top if the word is behind the card
    React.useLayoutEffect(() => {
        if (!shown || !cardRef.current) {
            return;
        }
        const height = cardRef.current.getBoundingClientRect().height;
        const bottomCardTop = window.innerHeight - EDGE_OFFSET - height;
        const topCardBottom = EDGE_OFFSET + height;
        const r = shown.rect;
        if (!r || r.bottom < bottomCardTop - GAP) {
            setPlacement("bottom");
        } else if (r.top > topCardBottom + GAP) {
            setPlacement("top");
        } else {
            // tall card on a small window: the side with more room
            setPlacement(r.top > window.innerHeight - r.bottom ? "top" : "bottom");
        }
    }, [shown]);

    React.useEffect(() => {
        if (!shown) {
            return undefined;
        }
        const close = () => setShown(undefined);
        window.addEventListener(DICTIONARY_POPUP_CLOSE_EVENT, close);
        return () => window.removeEventListener(DICTIONARY_POPUP_CLOSE_EVENT, close);
    }, [shown]);

    if (!shown) {
        return <></>;
    }

    const posLabel: Record<TPartOfSpeech, string> = {
        n: __("reader.dictionary.noun"),
        v: __("reader.dictionary.verb"),
        a: __("reader.dictionary.adjective"),
        r: __("reader.dictionary.adverb"),
    };

    return (
        <div
            ref={cardRef}
            data-dictionary-popup
            role="region"
            aria-live="polite"
            aria-label={__("reader.dictionary.title")}
            style={{
                position: "fixed",
                left: "50%",
                transform: "translateX(-50%)",
                [placement]: `${EDGE_OFFSET}px`,
                zIndex: 1000,
                width: "min(520px, calc(100vw - 40px))",
                maxHeight: "40vh",
                overflowY: "auto",
                padding: "12px 16px",
                borderRadius: "8px",
                border: "1px solid var(--color-button-border)",
                background: "var(--color-neutral-base)",
                color: "var(--color-text-primary)",
                boxShadow: "0 4px 16px rgba(0, 0, 0, 0.25)",
                fontSize: "14px",
                lineHeight: 1.4,
            }}
        >
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "10px" }}>
                <strong style={{ fontSize: "16px" }}>{shown.results[0]?.lemma ?? shown.word}</strong>
                <button
                    onClick={() => setShown(undefined)}
                    aria-label={__("reader.dictionary.close")}
                    title={__("reader.dictionary.close")}
                    style={{ border: "none", background: "transparent", color: "inherit", cursor: "pointer", fontSize: "18px", lineHeight: 1 }}
                >×</button>
            </div>
            {shown.results.length === 0
                ? <p style={{ margin: "6px 0 0" }}>{__("reader.dictionary.notFound")}</p>
                : shown.results.map(({ lemma, entry }, i) => (
                    <div key={lemma}>
                        {i > 0 ? <strong style={{ display: "block", marginTop: "10px", fontSize: "15px" }}>{lemma}</strong> : <></>}
                        {(Object.keys(entry) as TPartOfSpeech[]).map((pos) => (
                            <div key={pos} style={{ marginTop: "6px" }}>
                                <em style={{ color: "var(--color-brand-primary)" }}>{posLabel[pos]}</em>
                                <ol style={{ margin: "2px 0 0", paddingInlineStart: "20px" }}>
                                    {entry[pos].slice(0, MAX_SENSES_SHOWN).map(([definition, example], j) => (
                                        <li key={j}>
                                            {definition}
                                            {example ? <span style={{ opacity: 0.75 }}> — “{example}”</span> : <></>}
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        ))}
                    </div>
                ))}
        </div>
    );
};
