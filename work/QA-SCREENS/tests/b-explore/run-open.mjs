// The shop with /pay/ and /order-status/ open (throwaway build in uat/) and the local fake of the order script beside it. TK_UAT_SLOT=28 node <this>
import { createFake } from '../../../../scripts/uat/fake-apps-script.mjs';
import { slotFrom } from '../../../../scripts/uat/slot.mjs';
const slot = slotFrom(process.env.TK_UAT_SLOT);
const fake = createFake({ root: process.cwd(), siteUrl: `http://localhost:${4321 + slot * 10}`, slot });
await fake.listen(8787 + slot * 10, '127.0.0.1');
await import('../../../PAY-DEVICE/explore/serve-open.mjs');
