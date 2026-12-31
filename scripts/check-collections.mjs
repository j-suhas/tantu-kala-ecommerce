// The collection part of the content check (L1-4). Called by validate-content.mjs.
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { collectionProblems } from '../src/lib/collections.ts';

/** `errors` as validate-content.mjs collects them, `notices` as it prints them. */
export async function checkCollections(root, products, taxonomy) {
  const file = 'src/config/collections.mjs';
  let config;
  try {
    config = await import(pathToFileURL(resolve(root, file)).href);
  } catch (error) {
    return {
      errors: [{
        message: `${file} cannot be read. Look for a value without quotes, such as blue instead of 'blue', a missing comma, a bracket that is not closed, or an apostrophe inside '...' text (write such text in double quotes). Details: ${error.message}`,
      }],
      notices: [],
    };
  }
  const { problems, warnings } = collectionProblems(config.COLLECTIONS, { taxonomy, products });
  return { errors: problems.map((message) => ({ message })), notices: warnings };
}
