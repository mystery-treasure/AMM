#!/bin/bash
cd "$(dirname "$0")"
# Vite 从项目根目录读取 .env（vite.config.ts 中 envDir='..' 指向此处）
npm run dev --prefix frontend
