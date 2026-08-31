import typescriptEslint from "@typescript-eslint/eslint-plugin"

export default [
    {
        ignores: ["dist/**", ".vscode/**"],
    },
    ...typescriptEslint.configs["flat/recommended"],
    {
        files: ["**/*.{js,ts,tsx}"],
        rules: {
            "no-case-declarations": "off",
            "no-console": "off",
            "no-unused-vars": "off",
            "@typescript-eslint/no-explicit-any": "off",
            "@typescript-eslint/no-unused-vars": "warn",
            "@typescript-eslint/no-use-before-define": "error",
            "no-useless-constructor": "off",
            "@typescript-eslint/no-useless-constructor": "error",
        },
    },
]
