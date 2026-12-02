import { describe, expect, it } from "@jest/globals";
import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { candidateLemmas, normalizeWord } from "readium-desktop/renderer/reader/dictionary/morphy";

const dataDir = path.join(__dirname, "../../../../external-assets/dictionary/en");
const load = (name: string) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dataDir, name))).toString("utf8"));
const exceptions: Record<string, string[]> = load("exceptions.json.gz");
const shards = new Map<string, Record<string, unknown>>();
const has = (lemma: string) => {
    const key = /^[a-z]/.test(lemma) ? lemma[0] : "_";
    if (!shards.has(key)) shards.set(key, load(`${key}.json.gz`));
    return Object.prototype.hasOwnProperty.call(shards.get(key), lemma);
};
const firstBaseForm = (selection: string) => {
    const word = normalizeWord(selection);
    return word && candidateLemmas(word, exceptions).filter((c) => c !== word).find(has);
};

describe("dictionary word normalisation", () => {
    it.each([
        ["Reading,", "reading"], ["“Hello”", "hello"], ["Thorium’s", "thorium"], ["café", "cafe"], ["well-being", "well-being"],
    ])("normalises %s", (input, expected) => expect(normalizeWord(input)).toBe(expected));

    it.each(["two words", "", "   ", "1984", "x".repeat(41)])("rejects %p (not a single word)", (input) => {
        expect(normalizeWord(input)).toBeUndefined();
    });
});

describe("dictionary base forms against the bundled WordNet data", () => {
    it.each([
        ["studies", "study"], ["boxes", "box"], ["running", "run"], ["stopped", "stop"], ["hoping", "hope"],
        ["mice", "mouse"], ["children", "child"], ["went", "go"], ["better", "good"], ["largest", "large"],
    ])("%s -> %s", (form, base) => expect(firstBaseForm(form)).toBe(base));

    it("keeps the word itself first when it is an entry (running is also a noun)", () => {
        expect(candidateLemmas("running", exceptions)[0]).toBe("running");
        expect(has("running")).toBe(true);
    });
});
