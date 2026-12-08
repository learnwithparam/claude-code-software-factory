// The ports this repo runs on. None is a framework default (3000, 5173, 8080), so
// iLinear never fights another local app. tests/ports.test.ts pins every server to these.
export const PORTS = { api: 8820, web: 8821, board: 8822 } as const;
