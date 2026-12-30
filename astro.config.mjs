import { defineConfig } from 'astro/config'
import react from '@astrojs/react'
export default defineConfig({integrations:[react()],output:'static',site:'https://kobulovulugbek.github.io',base: process.env.GITHUB_ACTIONS ? '/siteops-control-center/' : '/'})
