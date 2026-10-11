import js from "@eslint/js";
import vue from "eslint-plugin-vue";
import vueTs from "@vue/eslint-config-typescript";

export default [
  js.configs.recommended,
  ...vue.configs["flat/recommended"],
  ...vueTs(),
  {
    files: ["src/**/*.{ts,vue}"],
    rules: {
      "vue/multi-word-component-names": "off"
    }
  }
];
