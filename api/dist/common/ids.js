"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.newId = newId;
const node_crypto_1 = require("node:crypto");
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32
/** Time-sortable ID with a type prefix, e.g. pay_01JF8Z6Q3W8K2N5T7VXYZ0ABCD. */
function newId(prefix) {
    let time = Date.now();
    let ts = '';
    for (let i = 0; i < 10; i++) {
        ts = ALPHABET[time % 32] + ts;
        time = Math.floor(time / 32);
    }
    const rand = (0, node_crypto_1.randomBytes)(10);
    let r = '';
    for (const b of rand)
        r += ALPHABET[b % 32];
    return `${prefix}_${ts}${r}`;
}
//# sourceMappingURL=ids.js.map