try {
  require('bytenode');
  require('./main.jsc');
} catch (err) {
  const { dialog, app } = require('electron');
  app.on('ready', () => {
    dialog.showErrorBox(
      'Startup Error',
      'The ERP core logic failed to load. This usually happens if the binary compilation is incompatible with the Electron version.\n\nError details: ' + err.message
    );
    app.quit();
  });
}
