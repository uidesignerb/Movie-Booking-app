'use strict';

const { HttpError } = require('./http');

// Restricted demo flow: shared demo accounts may create and change their own records,
// but cannot alter or delete the seeded sample data that every reviewer relies on.
function assertCanModify(user, doc) {
  if (user && user.isDemo && doc && doc.isSeed) {
    throw new HttpError(403, 'Demo accounts cannot change the sample data. Create your own record to try this action.');
  }
}

module.exports = { assertCanModify };
