import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";

/**
 * Trims and lowercases a value with the given locale so entered values and cipher
 * values are compared consistently.
 *
 * @param value - The value to normalize.
 * @param locale - The locale to lowercase with.
 */
function normalizeForMatching(value: string, locale?: string): string {
  return value.trim().toLocaleLowerCase(locale);
}

/**
 * Collects the values a cipher can be matched against: the cipher name, the login username,
 * and the passkey username (the inline menu shows it in place of the login username for
 * passkey entries).
 *
 * @param cipher - The cipher to collect values for.
 */
function getCipherMatchValues(cipher: CipherView): string[] {
  const passkeyUsername = cipher.login?.fido2Credentials?.[0]?.userName;
  return [cipher.name, cipher.login?.username, passkeyUsername].filter(
    (value): value is string => typeof value === "string" && value.length > 0,
  );
}

/**
 * Scores a cipher against the entered value. Lower is a stronger match:
 * 0 exact, 1 prefix, 2 substring. Returns `null` when nothing matches.
 */
function getCipherMatchRank(
  cipher: CipherView,
  normalizedEnteredValue: string,
  locale?: string,
): number | null {
  let bestRank: number | null = null;
  for (const value of getCipherMatchValues(cipher)) {
    const normalizedValue = normalizeForMatching(value, locale);
    let rank: number | null = null;
    if (normalizedValue === normalizedEnteredValue) {
      rank = 0;
    } else if (normalizedValue.startsWith(normalizedEnteredValue)) {
      rank = 1;
    } else if (normalizedValue.includes(normalizedEnteredValue)) {
      rank = 2;
    }
    if (rank !== null && (bestRank === null || rank < bestRank)) {
      bestRank = rank;
    }
  }
  return bestRank;
}

/**
 * Narrows inline menu cipher entries by a value the user entered. An entry matches when its
 * name, login username, or passkey username contains the value (case-insensitive). Matches are
 * ordered by relevance (exact, then prefix, then substring); entries with the same relevance
 * keep their original order. Never adds entries.
 *
 * @param inlineMenuCipherEntries - The page-matched inline menu cipher entries, keyed by inline menu cipher id.
 * @param enteredValue - The value entered in the focused field.
 * @param locale - The locale used to lowercase the entered and cipher values.
 * @returns The matching entries, or `undefined` when the entered value is empty or only whitespace and no filter applies.
 */
export function filterInlineMenuCiphersByEnteredValue(
  inlineMenuCipherEntries: [string, CipherView][],
  enteredValue: string,
  locale?: string,
): [string, CipherView][] | undefined {
  const normalizedEnteredValue = normalizeForMatching(enteredValue, locale);
  if (!normalizedEnteredValue) {
    return undefined;
  }

  return inlineMenuCipherEntries
    .map(
      (entry, index) =>
        [entry, getCipherMatchRank(entry[1], normalizedEnteredValue, locale), index] as const,
    )
    .filter(
      (ranked): ranked is readonly [[string, CipherView], number, number] => ranked[1] !== null,
    )
    .sort((a, b) => a[1] - b[1] || a[2] - b[2])
    .map(([entry]) => entry);
}
