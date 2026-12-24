export type LayoutPosition = {
    x: number;
    y: number;
}

export type PoolTableSettings = {
    id: string;
    number: number;
    active: boolean;
    position: LayoutPosition;
}

export type ColorTheme = "purple" | "red";
export type MenuLogo = "default" | "wpc";

export type AppSettings = {
    version: 1;
    poolTablesEnabled: boolean;
    poolTables: PoolTableSettings[];
    deskPosition: LayoutPosition;
    syncGameAnimations: boolean;
    colorTheme: ColorTheme;
    menuLogo: MenuLogo;
    dynamicMatchPairing: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePosition(value: unknown, label: string): LayoutPosition {
    if (!isRecord(value) ||
        typeof value.x !== "number" ||
        typeof value.y !== "number" ||
        !Number.isFinite(value.x) ||
        !Number.isFinite(value.y) ||
        value.x < 0 || value.x > 1 ||
        value.y < 0 || value.y > 1) {
        throw new Error(`${label} must have x and y coordinates between 0 and 1.`);
    }

    return {x: value.x, y: value.y};
}

export function createDefaultAppSettings(): AppSettings {
    return {
        version: 1,
        poolTablesEnabled: false,
        poolTables: [],
        deskPosition: {x: 0.5, y: 0.9},
        syncGameAnimations: false,
        colorTheme: "purple",
        menuLogo: "default",
        dynamicMatchPairing: false
    };
}

export function parseAppSettings(json: string): AppSettings {
    const parsed: unknown = JSON.parse(json);
    if (!isRecord(parsed) || parsed.version !== 1) {
        throw new Error("The settings file has an unsupported format version.");
    }
    if (typeof parsed.poolTablesEnabled !== "boolean" || !Array.isArray(parsed.poolTables)) {
        throw new Error("The settings file is missing required pool table settings.");
    }

    const syncGameAnimations = parsed.syncGameAnimations === undefined
        ? false
        : parsed.syncGameAnimations;
    const colorTheme = parsed.colorTheme === undefined ? "purple" : parsed.colorTheme;
    const menuLogo = parsed.menuLogo === undefined ? "default" : parsed.menuLogo;
    const dynamicMatchPairing = parsed.dynamicMatchPairing === undefined
        ? false
        : parsed.dynamicMatchPairing;
    if (typeof syncGameAnimations !== "boolean") {
        throw new Error("The sync game animations setting must be a boolean.");
    }
    if (colorTheme !== "purple" && colorTheme !== "red") {
        throw new Error("The color theme setting is invalid.");
    }
    if (menuLogo !== "default" && menuLogo !== "wpc") {
        throw new Error("The menu logo setting is invalid.");
    }
    if (typeof dynamicMatchPairing !== "boolean") {
        throw new Error("The dynamic match pairing setting must be a boolean.");
    }

    const ids = new Set<string>();
    const numbers = new Set<number>();
    const poolTables = parsed.poolTables.map((value, index): PoolTableSettings => {
        if (!isRecord(value) ||
            typeof value.id !== "string" ||
            value.id.trim() === "" ||
            typeof value.number !== "number" ||
            !Number.isInteger(value.number) ||
            value.number < 1 ||
            typeof value.active !== "boolean") {
            throw new Error(`Pool table ${index + 1} has invalid settings.`);
        }
        if (ids.has(value.id) || numbers.has(value.number)) {
            throw new Error(`Pool table ${value.number} is duplicated in the settings file.`);
        }
        ids.add(value.id);
        numbers.add(value.number);

        return {
            id: value.id,
            number: value.number,
            active: value.active,
            position: parsePosition(value.position, `Pool table ${value.number}`)
        };
    });

    return {
        version: 1,
        poolTablesEnabled: parsed.poolTablesEnabled,
        poolTables,
        deskPosition: parsePosition(parsed.deskPosition, "Tournament desk"),
        syncGameAnimations,
        colorTheme,
        menuLogo,
        dynamicMatchPairing
    };
}
