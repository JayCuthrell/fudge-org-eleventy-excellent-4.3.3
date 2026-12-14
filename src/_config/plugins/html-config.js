import minifyHtml from '@minify-html/node';
import { Buffer } from 'node:buffer';

const isProduction = process.env.ELEVENTY_ENV === 'production';

export const htmlConfig = eleventyConfig => {
  eleventyConfig.addTransform('html-minify', (content, path) => {
    // Only run on HTML files in production
    if (path && path.endsWith('.html') && isProduction) {
      try {
        const minified = minifyHtml.minify(Buffer.from(content), {
          keep_closing_tags: true,
          keep_comments: false,
          keep_html_and_head_opening_tags: true,
          keep_spaces_between_attributes: true,
          keep_ssi_comments: false,
          preserve_brace_template_syntax: false,
          preserve_quote_characters: true
        });

        let html = minified.toString('utf-8');

        // Fallback guarantee for older @minify-html/node versions that ignore preserve_quote_characters:
        // Ensure all <meta ...> attribute values remain double-quoted for LinkedInBot / social scrapers
        html = html.replace(/<meta\b[^>]*>/gi, tag =>
          tag.replace(/(\b(?:property|name|content|media|charset)=)([^\s"'>]+)/gi, '$1"$2"')
        );

        return html;
      } catch (err) {
        console.error('Error minifying HTML:', err);
        return content;
      }
    }

    return content;
  });
};