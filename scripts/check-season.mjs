// The season part of the content check (SEASON-1). Called by validate-content.mjs.
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { seasonProblems } from '../src/lib/season.ts';

/** `[{ message }]`, the shape validate-content.mjs collects. */
export async function seasonErrors(root, products, occasions) {
  const file = 'src/config/seasons.mjs';
  let config;
  try {
    config = await import(pathToFileURL(resolve(root, file)).href);
  } catch (error) {
    return [{
      message: `${file} cannot be read. Look for a value without quotes, such as diwali instead of 'diwali', a missing comma, a bracket that is not closed, or an apostrophe inside '...' text (write such text in double quotes). Details: ${error.message}`,
    }];
  }
  const folder = resolve(root, 'public/images/home');
  const images = existsSync(folder) ? readdirSync(folder) : [];
  return seasonProblems(config, { occasions, products, images }).map((message) => ({ message }));
}
