(function() {

const { ipcRenderer } = require('electron')

window.system_clearClipboard = function() {
    ipcRenderer.send("clear-clipboard");
}

window.system_openTerminalAsync = function() {
    return execPromise("weston-terminal")
}

})();