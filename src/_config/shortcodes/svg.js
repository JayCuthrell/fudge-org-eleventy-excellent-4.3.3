/**
 * Generates an optimized SVG shortcode with optional attributes.
 *
 * @param {string} svgName - The name of the SVG file (without the .svg extension).
 * @param {string} [ariaName=''] - The ARIA label for the SVG.
 * @param {string} [className=''] - The CSS class name for the SVG.
 * @param {string} [styleName=''] - The inline style for the SVG.
 * @returns {Promise<string>} The optimized SVG shortcode.
 */

import {optimize} from 'svgo';
import {readFileSync} from 'node:fs';

const svgCache = new Map();

export const clearSvgCache = () => svgCache.clear();

export const svgShortcode = (svgName, ariaName = '', className = '', styleName = '') => {
  let optimizedSvg = svgCache.get(svgName);
  if (!optimizedSvg) {
    const svgData = readFileSync(`./src/assets/svg/${svgName}.svg`, 'utf8');
    optimizedSvg = optimize(svgData).data;
    svgCache.set(svgName, optimizedSvg);
  }

  return optimizedSvg.replace(
    /<svg(.*?)>/,
    `<svg$1 ${ariaName ? `aria-label="${ariaName}"` : 'aria-hidden="true"'} ${className ? `class="${className}"` : ''} ${styleName ? `style="${styleName}"` : ''} >`
  );
};
