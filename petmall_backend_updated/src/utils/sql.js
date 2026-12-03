// { camelKey: 'snake_col' } map ke hisaab se UPDATE ka SET part banata hai (sirf bheje gaye fields)

exports.buildUpdate = (data, map) => {
  const sets = [];
  const params = [];
  for (const [key, col] of Object.entries(map)) {
    if (data[key] !== undefined) {
      sets.push(`${col}=?`);
      params.push(data[key]);
    }
  }
  return { sets, params };
};
