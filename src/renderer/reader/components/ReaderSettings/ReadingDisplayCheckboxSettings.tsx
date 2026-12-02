// ==LICENSE-BEGIN==
// Copyright 2017 European Digital Reading Lab. All rights reserved.
// Licensed to the Readium Foundation under one or more contributor license agreements.
// Use of this source code is governed by a BSD-style license
// that can be found in the LICENSE file exposed on Github (readium) in the project repository.
// ==LICENSE-END==

import * as stylesGlobal from "readium-desktop/renderer/assets/styles/global.scss";
import * as stylesReader from "readium-desktop/renderer/assets/styles/reader-app.scss";
import * as stylesSettings from "readium-desktop/renderer/assets/styles/components/settings.scss";

import * as React from "react";

import * as CheckIcon from "readium-desktop/renderer/assets/icons/singlecheck-icon.svg";
import SVG from "readium-desktop/renderer/common/components/SVG";
import { useReaderConfigAll, useSaveReaderConfigDebounced } from "readium-desktop/renderer/common/hooks/useReaderConfig";
import { useTranslator } from "readium-desktop/renderer/common/hooks/useTranslator";
import { IReaderSettingsProps } from "readium-desktop/renderer/reader/components/options-values";
import { RadioGroupItem } from "readium-desktop/renderer/reader/components/ReaderSettings/ReaderSettings";
import { RadioGroup } from "readium-desktop/renderer/common/components/RadioGroupComponent";

export const ReadingDisplayCheckboxSettings = ({
    disableRTLFlip,
    setDisableRTLFlip,
    onlyOptionIds,
}:
    {
        disableRTLFlip: IReaderSettingsProps["disableRTLFlip"],
        setDisableRTLFlip: IReaderSettingsProps["setDisableRTLFlip"],
        onlyOptionIds?: string[], // e.g. PDF Display tab: ["boldFixationCheckBox"]
    },
) => {
    const [__] = useTranslator();

    const set = useSaveReaderConfigDebounced();
    const { enableMathJax, enablePageBreakMarginIndicators, reduceMotion, noFootnotes, noTemporaryNavTargetOutline, noRuby, boldFixation, boldFixationWeight, boldFixationAmount, dictionaryPopup } = useReaderConfigAll();

    const options = [
        {
            id: "boldFixationCheckBox",
            name: "boldFixationCheckBox",
            label: __("reader.settings.boldFixation"),
            checked: boldFixation,
            onChange: () => {
                set({ boldFixation: !boldFixation });
            },
        },
        {
            id: "dictionaryPopupCheckBox",
            name: "dictionaryPopupCheckBox",
            label: __("reader.settings.dictionaryPopup"),
            checked: dictionaryPopup,
            onChange: () => {
                set({ dictionaryPopup: !dictionaryPopup });
            },
        },
        {
            id: "mathjax",
            name: "mathjax",
            label: __("reader.settings.mathjax"),
            checked: enableMathJax,
            onChange: () => {
                if (enableMathJax === false) {
                    // MathJax menu disabled => no need to disable pagination and switch to scroll
                    // set({ paged: false, enableMathJax: true });
                    set({ enableMathJax: true });
                    return;
                }
                set({ enableMathJax: false });
            },
        },
        {
            id: "enablePageBreakMarginIndicators",
            name: "enablePageBreakMarginIndicators",
            label: __("reader.settings.enablePageBreakMarginIndicators"),
            checked: enablePageBreakMarginIndicators,
            onChange: () => {
                set({ enablePageBreakMarginIndicators: !enablePageBreakMarginIndicators });
            },
        },
        {
            id: "reduceMotionCheckBox",
            name: "reduceMotionCheckBox",
            label: __("reader.settings.reduceMotion"),
            checked: reduceMotion,
            onChange: () => {
                set({ reduceMotion: !reduceMotion });
            },
        },
        {
            id: "noFootnotesCheckBox",
            name: "noFootnotesCheckBox",
            label: __("reader.settings.noFootnotes"),
            checked: noFootnotes,
            onChange: () => {
                set({ noFootnotes: !noFootnotes });
            },
        },
        {
            id: "noTemporaryNavTargetOutlineCheckBox",
            name: "noTemporaryNavTargetOutlineCheckBox",
            label: __("reader.settings.noTemporaryNavTargetOutline"),
            checked: noTemporaryNavTargetOutline,
            onChange: () => {
                set({ noTemporaryNavTargetOutline: !noTemporaryNavTargetOutline });
            },
        },
        {
            id: "noRubyCheckBox",
            name: "noRubyCheckBox",
            label: __("reader.settings.noRuby"),
            checked: noRuby,
            onChange: () => {
                set({ noRuby: !noRuby });
            },
        },
        {
            id: "noRTLFlipCheckBox",
            name: "noRTLFlipCheckBox",
            label: __("reader.settings.noRTLFlip"),
            checked: disableRTLFlip,
            onChange: () => {
                setDisableRTLFlip(!disableRTLFlip);
            },
        },
    ].filter((option) => !onlyOptionIds || onlyOptionIds.includes(option.id));

    return (
        <div>
            {options.map((option) => (
                <section key={option.id}>
                    <div className={stylesReader.display_checkbox_section}>
                        <input
                            id={option.id}
                            type="checkbox"
                            name={option.name}
                            onChange={option.onChange}
                            defaultChecked={option.checked}
                            className={stylesGlobal.checkbox_custom_input}
                        />
                        <label htmlFor={option.id} style={{ margin: "0 5px", height: "unset" }} className={stylesGlobal.checkbox_custom_label}>
                            <div
                                tabIndex={0}
                                role="checkbox"
                                aria-checked={option.checked}
                                aria-label={option.label}
                                onKeyDown={(e) => {
                                    // if (e.code === "Space") {
                                    if (e.key === " ") {
                                        e.preventDefault(); // prevent scroll
                                    }
                                }}
                                onKeyUp={(e) => {
                                    // if (e.code === "Space") {
                                    if (e.key === " ") {
                                        e.preventDefault();
                                        option.onChange();
                                    }
                                }}
                                className={stylesGlobal.checkbox_custom}
                                style={{ border: option.checked ? "2px solid transparent" : "2px solid var(--color-text-primary)", backgroundColor: option.checked ? "var(--color-brand-primary)" : "transparent" }}>
                                {option.checked ?
                                    <SVG ariaHidden svg={CheckIcon} />
                                    :
                                    <></>
                                }
                            </div>
                            <span aria-hidden>
                                {option.label}
                            </span>
                        </label>
                    </div>
                    {option.id === "boldFixationCheckBox" && boldFixation ?
                        <div style={{ margin: "5px 0 15px 35px", display: "flex", flexDirection: "column", gap: "10px" }}>
                            <div className={stylesSettings.display_options} style={{ minHeight: "unset", alignItems: "center", gap: "10px" }}>
                                <span aria-hidden style={{ minWidth: "11em" }}>{__("reader.settings.boldFixationWeight")}</span>
                                <RadioGroup aria-label={__("reader.settings.boldFixationWeight")} orientation="horizontal" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
                                    value={boldFixationWeight} onValueChange={(v) => set({ boldFixationWeight: v })}>
                                    <RadioGroupItem value="0.02" description={__("reader.settings.boldFixationWeightLight")} />
                                    <RadioGroupItem value="0.03" description={__("reader.settings.boldFixationWeightMedium")} />
                                    <RadioGroupItem value="0.045" description={__("reader.settings.boldFixationWeightStrong")} />
                                    <RadioGroupItem value="0.06" description={__("reader.settings.boldFixationWeightExtra")} />
                                </RadioGroup>
                            </div>
                            <div className={stylesSettings.display_options} style={{ minHeight: "unset", alignItems: "center", gap: "10px" }}>
                                <span aria-hidden style={{ minWidth: "11em" }}>{__("reader.settings.boldFixationAmount")}</span>
                                <RadioGroup aria-label={__("reader.settings.boldFixationAmount")} orientation="horizontal" style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}
                                    value={boldFixationAmount} onValueChange={(v) => set({ boldFixationAmount: v })}>
                                    <RadioGroupItem value="0.3" description={__("reader.settings.boldFixationAmountLess")} />
                                    <RadioGroupItem value="0.45" description={__("reader.settings.boldFixationAmountNormal")} />
                                    <RadioGroupItem value="0.6" description={__("reader.settings.boldFixationAmountMore")} />
                                </RadioGroup>
                            </div>
                        </div>
                        : <></>}
                </section>

            ))}
        </div>
    );
};
