/**
 * Most adjustments must be made in `./src/_config/*`
 *
 * Hint VS Code for eleventyConfig autocompletion.
 * © Henry Desroches - https://gist.github.com/xdesro/69583b25d281d055cd12b144381123bf
 * @param {import("@11ty/eleventy/src/UserConfig")} eleventyConfig -
 * @returns {Object} -
 */

// register dotenv for process.env.* variables to pickup
import dotenv from 'dotenv';
dotenv.config();

// add yaml support
import yaml from 'js-yaml';

//  config import
import {
  getAllPosts,
  getPostsMissingOgImage,
  getPostRelations,
  showInSitemap,
  tagList
} from './src/_config/collections.js';
import events from './src/_config/events.js';
import filters from './src/_config/filters.js';
import plugins from './src/_config/plugins.js';
import shortcodes from './src/_config/shortcodes.js';

const WEBC_TAG_RE = /<custom-(?:youtube|peertube|svg|easteregg)\b/;

export default async function (eleventyConfig) {
  let webcComponentsMap = false;

  // --------------------- Events: before build
  eleventyConfig.on('eleventy.before', async () => {
    webcComponentsMap = false;
    shortcodes.clearSvgCache();
    await Promise.all([events.buildAllCss(), events.buildAllJs()]);
  });

  // --------------------- custom watch targets
  eleventyConfig.addWatchTarget('./src/assets/**/*.{css,js}');
  eleventyConfig.addWatchTarget('./src/_includes/**/*.{webc}');

  // --------------------- layout aliases
  eleventyConfig.addLayoutAlias('base', 'base.njk');
  eleventyConfig.addLayoutAlias('page', 'page.njk');
  eleventyConfig.addLayoutAlias('post', 'post.njk');
  eleventyConfig.addLayoutAlias('tags', 'tags.njk');

  //	---------------------  Collections
  eleventyConfig.addCollection('allPosts', getAllPosts);
  eleventyConfig.addCollection('postsMissingOgImage', getPostsMissingOgImage);
  eleventyConfig.addCollection('postRelations', getPostRelations);
  eleventyConfig.addCollection('showInSitemap', showInSitemap);
  eleventyConfig.addCollection('tagList', tagList);

  // ---------------------  Plugins
  eleventyConfig.addPlugin(plugins.drafts);

  eleventyConfig.addPlugin(plugins.EleventyRenderPlugin);
  eleventyConfig.addPlugin(plugins.rss);

  eleventyConfig.addPlugin(plugins.webc, {
    components: ['./src/_includes/webc/**/*.webc'],
    useTransform: false
  });

  const webcScopedHelpers = new Set(['css', 'js', 'html']);
  eleventyConfig.addTransform('selective-webc', async function (content) {
    if (
      typeof content !== 'string' ||
      this.inputPath?.endsWith('.webc') ||
      !(this.outputPath || '').endsWith('.html') ||
      !WEBC_TAG_RE.test(content)
    ) {
      return content;
    }

    const {WebC} = await import('@11ty/webc');
    const page = new WebC();
    if (webcComponentsMap === false) {
      webcComponentsMap = WebC.getComponentsMap(['./src/_includes/webc/**/*.webc']);
    }
    for (const helperName in eleventyConfig.javascriptFunctions) {
      page.setHelper(
        helperName,
        eleventyConfig.javascriptFunctions[helperName],
        webcScopedHelpers.has(helperName)
      );
    }
    page.setBundlerMode(false);
    page.defineComponents(webcComponentsMap);
    page.setContent(content, this.outputPath);
    const {html} = await page.compile({data: {}});
    return html;
  });

  eleventyConfig.addPlugin(plugins.eleventyImageTransformPlugin, {
    formats: ['webp', 'jpeg'],
    widths: ['auto'],
    failOnError: false,
    cacheOptions: {
      duration: '*'
    },
    htmlOptions: {
      imgAttributes: {
        loading: 'lazy',
        decoding: 'async',
        sizes: 'auto'
      },
      pictureAttributes: {}
    }
  });

  // ---------------------  bundle
  eleventyConfig.addBundle('css', {hoist: true});

  eleventyConfig.addPlugin(plugins.htmlConfig);

  // 	--------------------- Library and Data
  eleventyConfig.setLibrary('md', plugins.markdownLib);
  eleventyConfig.addDataExtension('yaml', contents => yaml.load(contents));

  // --------------------- Filters
  eleventyConfig.addFilter('toIsoString', filters.toISOString);
  eleventyConfig.addFilter('formatDate', filters.formatDate);
  eleventyConfig.addFilter('markdownFormat', filters.markdownFormat);
  eleventyConfig.addFilter('splitlines', filters.splitlines);
  eleventyConfig.addFilter('striptags', filters.striptags);
  eleventyConfig.addFilter('shuffle', filters.shuffleArray);
  eleventyConfig.addFilter('alphabetic', filters.sortAlphabetically);
  eleventyConfig.addFilter('slugify', filters.slugifyString);
  eleventyConfig.addFilter('splitTitle', filters.splitTitle);
  eleventyConfig.addFilter('base64', filters.base64);

  // --------------------- Shortcodes
  eleventyConfig.addShortcode('svg', shortcodes.svgShortcode);
  eleventyConfig.addShortcode('image', shortcodes.imageShortcode);
  eleventyConfig.addShortcode('year', () => `${new Date().getFullYear()}`);

  // --------------------- Events: after build
  eleventyConfig.on('eleventy.after', events.svgToJpeg);
  
  // --------------------- Passthrough File Copy

  // -- same path
  [
    'src/assets/fonts/',
    'src/assets/images/template/',
    'src/assets/images/favicon/',
    'src/assets/audio/',
    'src/admin/'
  ].forEach(path => eleventyConfig.addPassthroughCopy(path));

  eleventyConfig.addPassthroughCopy({
    // -- to root
    'src/assets/images/favicon/*': '/',

    // -- node_modules
    'node_modules/lite-youtube-embed/src/lite-yt-embed.{css,js}': `assets/components/`
  });

  // --------------------- general config
  return {
    markdownTemplateEngine: 'njk',

    dir: {
      output: 'dist',
      input: 'src',
      includes: '_includes',
      layouts: '_layouts'
    }
  };
}
