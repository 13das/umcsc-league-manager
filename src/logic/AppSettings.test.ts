import {describe, expect, it} from "vitest";
import {createDefaultAppSettings, parseAppSettings} from "./AppSettings";

describe("app settings", () => {
    it("creates the default disabled pool table configuration", () => {
        expect(createDefaultAppSettings()).toEqual({
            version: 1,
            poolTablesEnabled: false,
            poolTables: [],
            deskPosition: {x: 0.5, y: 0.9},
            syncGameAnimations: false,
            colorTheme: "purple",
            menuLogo: "default",
            dynamicMatchPairing: false
        });
    });

    it("uses general setting defaults for existing settings files", () => {
        const existingSettings = {
            version: 1,
            poolTablesEnabled: true,
            poolTables: [],
            deskPosition: {x: 0.5, y: 0.9}
        };

        expect(parseAppSettings(JSON.stringify(existingSettings))).toMatchObject({
            syncGameAnimations: false,
            colorTheme: "purple",
            menuLogo: "default",
            dynamicMatchPairing: false
        });
    });

    it("rejects duplicated table numbers and unsupported versions", () => {
        const duplicateNumbers = {
            version: 1,
            poolTablesEnabled: true,
            poolTables: [
                {id: "a", number: 4, active: true, position: {x: 0.2, y: 0.2}},
                {id: "b", number: 4, active: true, position: {x: 0.8, y: 0.2}}
            ],
            deskPosition: {x: 0.5, y: 0.9}
        };
        expect(() => parseAppSettings(JSON.stringify(duplicateNumbers))).toThrow(/duplicated/);
        expect(() => parseAppSettings(JSON.stringify({version: 2}))).toThrow(/unsupported format version/);
    });

    it("rejects invalid general setting values", () => {
        const settings = createDefaultAppSettings();
        expect(() => parseAppSettings(JSON.stringify({...settings, syncGameAnimations: "yes"}))).toThrow(/boolean/);
        expect(() => parseAppSettings(JSON.stringify({...settings, colorTheme: "blue"}))).toThrow(/color theme/);
        expect(() => parseAppSettings(JSON.stringify({...settings, menuLogo: "unknown"}))).toThrow(/logo/);
        expect(() => parseAppSettings(JSON.stringify({...settings, dynamicMatchPairing: "yes"}))).toThrow(/dynamic match pairing/);
    });
});
