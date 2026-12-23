import {describe, expect, it} from "vitest";
import {createDefaultAppSettings, parseAppSettings} from "./AppSettings";

describe("app settings", () => {
    it("creates the default disabled pool table configuration", () => {
        expect(createDefaultAppSettings()).toEqual({
            version: 1,
            poolTablesEnabled: false,
            poolTables: [],
            deskPosition: {x: 0.5, y: 0.9}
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
});
