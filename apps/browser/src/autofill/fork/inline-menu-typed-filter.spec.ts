import { mock } from "jest-mock-extended";

import { CipherType } from "@bitwarden/common/vault/enums";
import { CipherView } from "@bitwarden/common/vault/models/view/cipher.view";

import { filterInlineMenuCiphersByEnteredValue } from "./inline-menu-typed-filter";

describe("filterInlineMenuCiphersByEnteredValue", () => {
  const createEntry = (
    id: string,
    name: string | undefined,
    username: string | undefined,
  ): [string, CipherView] => [
    id,
    mock<CipherView>({ name, type: CipherType.Login, login: { username } }),
  ];

  const janeWork = createEntry("cipher-0", "Work account", "jane.doe@example.com");
  const johnPersonal = createEntry("cipher-1", "Personal", "john.doe@example.com");
  const jamieNoUsername = createEntry("cipher-2", "Jamie shared", undefined);
  const entries = [janeWork, johnPersonal, jamieNoUsername];

  it.each(["", "   "])("returns undefined when the entered value is %j", (enteredValue) => {
    expect(filterInlineMenuCiphersByEnteredValue(entries, enteredValue, "en")).toBeUndefined();
  });

  it("matches the trimmed, case-insensitive value against the username", () => {
    expect(filterInlineMenuCiphersByEnteredValue(entries, "  JANE ", "en")).toStrictEqual([
      janeWork,
    ]);
  });

  it("matches values that only contain the entered value", () => {
    expect(filterInlineMenuCiphersByEnteredValue(entries, "doe", "en")).toStrictEqual([
      janeWork,
      johnPersonal,
    ]);
  });

  it("matches a word in the middle of the cipher name", () => {
    const allcode = createEntry("cipher-3", "Allcode CSS AWS Login", "muneesh_allcode");
    const amazon = createEntry("cipher-4", "Amazon online shopping", "919597273031");
    const anil = createEntry("cipher-5", "Anil AWS Login", "info@assetize.it");
    expect(
      filterInlineMenuCiphersByEnteredValue([allcode, amazon, anil], "aws", "en"),
    ).toStrictEqual([allcode, anil]);
  });

  it("matches the passkey username", () => {
    const passkeyEntry: [string, CipherView] = [
      "cipher-6",
      mock<CipherView>({
        name: "Passkey site",
        type: CipherType.Login,
        login: { username: undefined, fido2Credentials: [{ userName: "pk-user" }] },
      }),
    ];
    expect(filterInlineMenuCiphersByEnteredValue([passkeyEntry], "pk-", "en")).toStrictEqual([
      passkeyEntry,
    ]);
  });

  it("orders exact, then prefix, then substring matches, keeping order within a rank", () => {
    const substring = createEntry("cipher-7", "My jane login", "x@example.com");
    const prefix = createEntry("cipher-8", "Other", "jane.smith@example.com");
    const exact = createEntry("cipher-9", "jane", "y@example.com");
    expect(
      filterInlineMenuCiphersByEnteredValue([substring, prefix, janeWork, exact], "jane", "en"),
    ).toStrictEqual([exact, prefix, janeWork, substring]);
  });

  it("matches the name of a cipher without a username", () => {
    expect(filterInlineMenuCiphersByEnteredValue(entries, "jamie", "en")).toStrictEqual([
      jamieNoUsername,
    ]);
  });

  it("returns an empty list when nothing matches", () => {
    expect(filterInlineMenuCiphersByEnteredValue(entries, "zed", "en")).toStrictEqual([]);
  });

  it("lowercases with the given locale", () => {
    // Turkish lowercases "I" to the dotless "ı", which a locale-unaware lowercase would not match.
    const dotlessEntry = createEntry("cipher-4", "Ivan", "ıvan@example.com");

    expect(filterInlineMenuCiphersByEnteredValue([dotlessEntry], "IVAN@", "tr")).toStrictEqual([
      dotlessEntry,
    ]);
    expect(filterInlineMenuCiphersByEnteredValue([dotlessEntry], "IVAN@", "en")).toStrictEqual([]);
  });
});
