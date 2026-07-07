const bytenode = require('bytenode');
const fs = require('fs');
const path = require('path');

async function compile() {
  const input = './main.js';
  const output = './main.jsc';

  console.log('--- Bytecode Compilation Started ---');
  
  try {
    if (!fs.existsSync(input)) {
      throw new Error('main.js not found! Build the project first.');
    }

    // Compile main.js to main.jsc
    await bytenode.compileFile({
      filename: input,
      output: output,
      compileAsModule: true
    });

    console.log('✅ Successfully created binary main.jsc');
    
    // Optional: Delete the original main.js from the build context to be safe
    // But we usually do this via the "files" configuration in package.json
    
  } catch (err) {
    console.error('❌ Compilation failed:', err);
    process.exit(1);
  }
}

compile();
