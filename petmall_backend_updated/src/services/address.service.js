// Logged-in user ke saved delivery addresses
const Address = require('../models/address.model');
const AppError = require('../utils/AppError');

const owned = async (id, userId) => {
  const a = await Address.findOwned(id, userId);
  if (!a) throw new AppError('Address not found', 404, 'NOT_FOUND');
  return a;
};

const list = (userId) => Address.listByUser(userId);

// Add. Same address dobara aaye to naya nahi banta, purana wahi return hota hai ({ address, created:false })
async function create(userId, d) {
  const dup = await Address.findDuplicate(userId, d.address, d.lat, d.lng);
  if (dup) return { address: dup, created: false };

  const first = (await Address.count(userId)) === 0;
  const id = await Address.create(userId, { ...d, isDefault: first || d.isDefault });
  if (d.isDefault && !first) await Address.setDefault(userId, id); // baaki ka default hatao
  return { address: await Address.findOwned(id, userId), created: true };
}

async function update(userId, id, d) {
  await owned(id, userId);
  await Address.update(id, d);
  if (d.isDefault) await Address.setDefault(userId, id);
  return Address.findOwned(id, userId);
}

async function remove(userId, id) {
  const a = await owned(id, userId);
  await Address.remove(id);
  // Default delete hua to sabse naya address default ban jaye
  if (a.isDefault) {
    const next = await Address.latestId(userId);
    if (next) await Address.setDefault(userId, next);
  }
}

async function makeDefault(userId, id) {
  await owned(id, userId);
  await Address.setDefault(userId, id);
  return Address.findOwned(id, userId);
}

module.exports = { list, create, update, remove, makeDefault };
