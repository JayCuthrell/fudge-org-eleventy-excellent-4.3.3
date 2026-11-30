import {existsSync} from 'node:fs';
import path from 'node:path';
import {slugifyString} from './filters/slugify.js';

/** All blog posts as a collection. */
export const getAllPosts = collection => {
  return collection.getFilteredByGlob('./src/posts/**/*.md').reverse();
};

/** Only posts that do not yet have a rendered Open Graph JPEG in dist. */
export const getPostsMissingOgImage = collection => {
  const allPosts = getAllPosts(collection);
  return allPosts.filter(post => {
    const slug = slugifyString(post.data.title || '');
    return !existsSync(path.join('dist/assets/og-images', `${slug}-preview.jpeg`));
  });
};

/** Precomputed O(N) prev/next and related-posts lookup keyed by post URL. */
export const getPostRelations = collection => {
  const allPosts = getAllPosts(collection);
  const postsByTag = new Map();

  for (let i = 0; i < allPosts.length; i++) {
    const post = allPosts[i];
    const tags = Array.isArray(post.data.tags)
      ? post.data.tags
      : post.data.tags
        ? [post.data.tags]
        : [];
    for (const tag of tags) {
      if (tag !== 'posts') {
        let list = postsByTag.get(tag);
        if (!list) {
          list = [];
          postsByTag.set(tag, list);
        }
        list.push({index: i, post});
      }
    }
  }

  const relations = Object.create(null);
  for (let i = 0; i < allPosts.length; i++) {
    const post = allPosts[i];
    const olderPost = allPosts[i + 1] || null;
    const newerPost = allPosts[i - 1] || null;

    const rawTags = Array.isArray(post.data.tags)
      ? post.data.tags
      : post.data.tags
        ? [post.data.tags]
        : [];
    const activeTags = rawTags.filter(t => t !== 'posts');

    let relatedPosts = [];
    if (activeTags.length === 1) {
      const candidates = postsByTag.get(activeTags[0]) || [];
      for (let j = 0; j < candidates.length && relatedPosts.length < 6; j++) {
        if (candidates[j].post.url !== post.url) {
          relatedPosts.push(candidates[j].post);
        }
      }
    } else if (activeTags.length > 1) {
      const candidateIndices = new Set();
      for (const tag of activeTags) {
        const candidates = postsByTag.get(tag) || [];
        for (const entry of candidates) {
          if (entry.post.url !== post.url) {
            candidateIndices.add(entry.index);
          }
        }
      }
      relatedPosts = Array.from(candidateIndices)
        .sort((a, b) => a - b)
        .slice(0, 6)
        .map(idx => allPosts[idx]);
    }

    relations[post.url] = {olderPost, newerPost, relatedPosts};
  }

  return relations;
};

/** All relevant pages as a collection for sitemap.xml */
export const showInSitemap = collection => {
  return collection.getFilteredByGlob('./src/**/*.{md,njk}');
};

/** All tags from all posts as a collection - excluding custom collections */
export const tagList = collection => {
  const tagsSet = new Set();
  collection.getAll().forEach(item => {
    if (!item.data.tags) return;
    item.data.tags.filter(tag => !['posts', 'docs', 'all'].includes(tag)).forEach(tag => tagsSet.add(tag));
  });
  return Array.from(tagsSet).sort();
};
