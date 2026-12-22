const P = { configure() {}, setLogLevel() {}, addCustomerInfoUpdateListener() {}, async getOfferings() { return { all: {}, current: null }; }, async getCustomerInfo() { throw new Error('off'); } };
export default P;
export const LOG_LEVEL = { ERROR: 'ERROR', WARN: 'WARN' };
export const PURCHASES_ERROR_CODE = {};
export const REPLACEMENT_MODE = {}; export const PRORATION_MODE = {}; export const PACKAGE_TYPE = {};
