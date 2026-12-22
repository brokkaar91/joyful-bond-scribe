// iOS wakes this one when an alarm of ours goes off.
const { extension } = require('../../plugin/withScreenTimeNative');

module.exports = extension('device-activity-monitor', 'ActivityMonitor');
