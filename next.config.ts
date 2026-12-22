import type { NextConfig } from "next";
import { BASE_PATH } from "./src/lib/site";

// Plain files for GitHub Pages. Folder-style URLs work there without any server rules.
const config: NextConfig = { output: "export", trailingSlash: true, basePath: BASE_PATH, images: { unoptimized: true } };
export default config;
