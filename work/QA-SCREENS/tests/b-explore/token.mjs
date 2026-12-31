// The key of a payment link as apps-script/Tokens.gs makes it, with the made-up secret of the local fake (scripts/uat/fake-apps-script.mjs).
import { createHmac } from 'node:crypto';
export const payToken = (ref) => createHmac('sha256', 'fake secret for the local test sheet').update(`pay|${ref}|`, 'utf8').digest().subarray(0, 16).toString('base64url');
