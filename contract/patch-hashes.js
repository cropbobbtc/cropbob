const fs = require('fs');
const path = require('path');
const base = path.join(__dirname, 'node_modules/@noble/hashes');

const pkg = JSON.parse(fs.readFileSync(path.join(base, 'package.json'), 'utf8'));

// Map old subpath names → new v2.x file locations
const shimMap = {
  'sha256':    './sha2.js',
  'sha512':    './sha2.js',
  'sha1':      './legacy.js',
  'sha3':      './sha3.js',
  'ripemd160': './legacy.js',
  'hmac':      './hmac.js',
  'hkdf':      './hkdf.js',
  'pbkdf2':    './pbkdf2.js',
  'scrypt':    './scrypt.js',
  'utils':     './utils.js',
};

for (const [name, target] of Object.entries(shimMap)) {
  const shimFile = './' + name + '.js';
  if (!pkg.exports[shimFile]) {
    pkg.exports[shimFile] = { import: shimFile, require: shimFile, default: shimFile };
    fs.writeFileSync(
      path.join(base, name + '.js'),
      'export * from "' + target + '";\n',
    );
    console.log('Shimmed: ' + shimFile + ' -> ' + target);
  }
}

fs.writeFileSync(path.join(base, 'package.json'), JSON.stringify(pkg, null, 2));
console.log('Done patching @noble/hashes');
