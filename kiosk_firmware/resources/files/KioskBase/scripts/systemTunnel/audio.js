(function() {

// -------------------------------------- service functions

function parseVolume(stdout) {
    const volumeMatch = stdout.match(/Volume:\s*([\d.]+)/)
    const mutedMatch = stdout.match(/\[MUTED\]/)
    return {
        volume: volumeMatch ? parseFloat(volumeMatch[1]) : null,
        muted: !!mutedMatch
    }
}

async function getVolumeAsync(device) {
    try {
        const {stdout} = await execPromise(`wpctl get-volume ${device}`)
        return parseVolume(stdout)
    } catch (error) {
        console.error(`Failed get volume for device "${device}":`, error)
        return { volume: 0, muted: false }
    }
}

function getVolume(device) {
    try {
        const stdout = execSync(`wpctl get-volume ${device}`, {encoding: 'utf8'})
        return parseVolume(stdout)
    } catch (error) {
        console.error(`Failed get volume for device "${device}":`, error)
        return { volume: 0, muted: false }
    }
}

function convertDeviceTypeToListType(deviceType) {
    return tocase.sentenceCase(deviceType) + "s"
}

// -------------------------------------- get input/output

window.audio_getOutput = function() {
    return getVolume("@DEFAULT_SINK@")
}

window.audio_getInput = function() {
    return getVolume("@DEFAULT_SOURCE@")
}

// async

window.audio_getOutputAsync = async function() {
    return await getVolumeAsync("@DEFAULT_SINK@")
}

window.audio_getInputAsync = async function() {
    return await getVolumeAsync("@DEFAULT_SOURCE@")
}

// -------------------------------------- get input/output wrap

window.audio_getOutputVolume = function() {
    return getVolume("@DEFAULT_SINK@").volume
}

window.audio_getInputVolume = function() {
    return getVolume("@DEFAULT_SOURCE@").volume
}

window.audio_getOutputMuted = function() {
    return getVolume("@DEFAULT_SINK@").muted
}

window.audio_getInputMuted = function() {
    return getVolume("@DEFAULT_SOURCE@").muted
}

// async

window.audio_getOutputVolumeAsync = async function() {
    return (await getVolumeAsync("@DEFAULT_SINK@")).volume
}

window.audio_getInputVolumeAsync = async function() {
    return (await getVolumeAsync("@DEFAULT_SOURCE@")).volume
}

window.audio_getOutputMutedAsync = async function() {
    return (await getVolumeAsync("@DEFAULT_SINK@")).muted
}

window.audio_getInputMutedAsync = async function() {
    return (await getVolumeAsync("@DEFAULT_SOURCE@")).muted
}

// -------------------------------------- set input/output

window.audio_setOutputVolume = function(volume) {
    execSync(`wpctl set-volume @DEFAULT_SINK@ ${volume}`)
}

window.audio_setInputVolume = function(volume) {
    execSync(`wpctl set-volume @DEFAULT_SOURCE@ ${volume}`)
}

window.audio_setOutputMuted = function(muted) {
    if (muted == true) muted = 1
    if (muted == false) muted = 0
    execSync(`wpctl set-mute @DEFAULT_SINK@ ${muted}`)
}

window.audio_setInputMuted = function(muted) {
    if (muted == true) muted = 1
    if (muted == false) muted = 0
    execSync(`wpctl set-mute @DEFAULT_SOURCE@ ${muted}`)
}

window.audio_setOutputVolumeAsync = function(volume) {
    return execPromise(`wpctl set-volume @DEFAULT_SINK@ ${volume}`)
}

window.audio_setInputVolumeAsync = function(volume) {
    return execPromise(`wpctl set-volume @DEFAULT_SOURCE@ ${volume}`)
}

window.audio_setOutputMutedAsync = function(muted) {
    if (muted == true) muted = 1
    if (muted == false) muted = 0
    return execPromise(`wpctl set-mute @DEFAULT_SINK@ ${muted}`)
}

window.audio_setInputMutedAsync = function(muted) {
    if (muted == true) muted = 1
    if (muted == false) muted = 0
    return execPromise(`wpctl set-mute @DEFAULT_SOURCE@ ${muted}`)
}

// -------------------------------------- get default devices

function parseDefaultDeviceFromStatus(stdout, type) {
    // type: 'Sinks' или 'Sources'
    const lines = stdout.split('\n');
    let inSection = false;

    for (const line of lines) {
        // Ищем начало секции "├─ Sinks:" или "├─ Sources:"
        if (line.includes(`├─ ${type}:`) || line.includes(`└─ ${type}:`)) {
            inSection = true;
            continue;
        }

        if (inSection) {
            // Если встретили другую секцию – выходим
            if (line.includes('├─') || line.includes('└─') || line.trim() === '' || line.trim() === '│') {
                break;
            }

            // Ищем строку с звёздочкой, например "│  *   46. имя"
            const match = line.match(/^\s*│\s*\*\s*(\d+)\.\s*(.+?)(?:\s*\[.*\])?$/);
            if (match) {
                return {
                    id: parseInt(match[1]),
                    name: match[2].trim()
                };
            }
        }
    }

    return null; // не найдено дефолтного устройства
}

window.audio_getDefaultAny = function(deviceType) {
    try {
        const stdout = execSync('wpctl status', { encoding: 'utf8' });
        return parseDefaultDeviceFromStatus(stdout, convertDeviceTypeToListType(deviceType));
    } catch (error) {
        console.error(`Failed to get default ${deviceType}:`, error);
        return null;
    }
}

window.audio_getDefaultOutput = function() {
    return audio_getDefaultAny("sink")
}

window.audio_getDefaultInput = function() {
    return audio_getDefaultAny("source")
}

// async
window.audio_getDefaultAnyAsync = async function(deviceType) {
    try {
        const { stdout } = await execPromise('wpctl status');
        return parseDefaultDeviceFromStatus(stdout, convertDeviceTypeToListType(deviceType));
    } catch (error) {
        console.error(`Failed to get default ${deviceType} async:`, error);
        return null;
    }
}

window.audio_getDefaultOutputAsync = async function() {
    return audio_getDefaultAnyAsync("sink")
}

window.audio_getDefaultInputAsync = async function() {
    return audio_getDefaultAnyAsync("source")
}

// -------------------------------------- list devices

function parseDeviceList(stdout, type) {
    const devices = [];
    const lines = stdout.split('\n');
    let inSection = false;

    for (const line of lines) {
        if (line.includes(`├─ ${type}:`) || line.includes(`└─ ${type}:`)) {
            inSection = true;
            continue;
        }

        if (inSection) {
            if (line.includes('├─') || line.includes('└─') || line.trim() === '' || line.trim() === '│') {
                break;
            }

            const match = line.match(/^\s*│\s+(?:\*\s+)?(\d+)\.\s*(.+?)(?:\s*\[.*\])?$/);
            if (match) {
                devices.push({
                    id: parseInt(match[1]),
                    name: match[2].trim()
                });
            }
        }
    }
    
    return devices;
}

window.audio_getAnyList = function(deviceType) {
    try {
        const stdout = execSync('wpctl status', {encoding: 'utf8'});
        return parseDeviceList(stdout, convertDeviceTypeToListType(deviceType));
    } catch (error) {
        console.error(`Failed to get ${deviceType}:`, error);
        return [];
    }
};

window.audio_getOutputsList = function() {
    return audio_getAnyList("sink")
};

window.audio_getInputsList = function() {
    return audio_getAnyList("source")
};

// async

window.audio_getAnyListAsync = async function(deviceType) {
    try {
        const {stdout} = await execPromise('wpctl status');
        return parseDeviceList(stdout, convertDeviceTypeToListType(deviceType));
    } catch (error) {
        console.error(`Failed to get ${deviceType} async:`, error);
        return [];
    }
}

window.audio_getOutputsListAsync = async function() {
    return audio_getAnyListAsync("sink")
}

window.audio_getInputsListAsync = async function() {
    return audio_getAnyListAsync("source")
}

// -------------------------------------- get/set default device

window.audio_getDeviceTypeFromId = function(deviceId) {
    try {
        const stdout = execSync(`wpctl inspect ${deviceId}`, { encoding: 'utf8' });

        // Ищем строку вида: * media.class = "Audio/Sink"
        const match = stdout.match(/media\.class\s*=\s*"([^"]+)"/);

        if (match) {
            const mediaClass = match[1];
            console.log("mediaClass", mediaClass);
            if (mediaClass === 'Audio/Sink') return 0;
            if (mediaClass === 'Audio/Source') return 1;
            if (mediaClass === 'Video/Source') return 2;
        }
    } catch (error) {
        console.error(`Failed to inspect device ${deviceId}:`, error);
    }

    return null; // Если не удалось определить
}

window.audio_getDeviceTypeFromIdAsync = async function(deviceId) {
    try {
        const { stdout } = await execPromise(`wpctl inspect ${deviceId}`);
        const match = stdout.match(/media\.class\s*=\s*"([^"]+)"/);
        if (match) {
            const mediaClass = match[1];
            console.log("mediaClass", mediaClass);
            if (mediaClass === 'Audio/Sink') return 0;
            if (mediaClass === 'Audio/Source') return 1;
            if (mediaClass === 'Video/Source') return 2;
        }
    } catch (error) {
        console.error(`Failed to inspect device ${deviceId}:`, error);
    }
    return null;
};

window.audio_setDefault = function(id) {
    try {
        execSync(`wpctl clear-default ${window.audio_getDeviceTypeFromId(id)}`); // чишу предедушие выборы
        execSync(`wpctl set-default ${id}`);
    } catch (error) {
        console.error(`Failed to set default device to ${id}:`, error);
    }
};

window.audio_setDefaultAsync = async function(id) {
    try {
        await execPromise(`wpctl clear-default ${await window.audio_getDeviceTypeFromIdAsync(id)}`);
        await execPromise(`wpctl set-default ${id}`);
    } catch (error) {
        console.error(`Failed to set default device to ${id}:`, error);
    }
};

window.audio_clearDefaultSink = function() {
    try {
        execSync(`wpctl clear-default 0`);
    } catch (error) {
        console.error(`Failed to clear sink device:`, error);
    }
};

window.audio_clearDefaultSinkAsync = async function() {
    try {
        await execPromise(`wpctl clear-default 0`);
    } catch (error) {
        console.error(`Failed to clear sink device:`, error);
    }
};

window.audio_clearDefaultSource = function() {
    try {
        execSync(`wpctl clear-default 1`);
    } catch (error) {
        console.error(`Failed to clear source device:`, error);
    }
};

window.audio_clearDefaultSourceAsync = async function() {
    try {
        await execPromise(`wpctl clear-default 1`);
    } catch (error) {
        console.error(`Failed to clear source device:`, error);
    }
};

window.audio_clearDefaultVideo = function() {
    try {
        execSync(`wpctl clear-default 2`);
    } catch (error) {
        console.error(`Failed to clear video device:`, error);
    }
};

window.audio_clearDefaultVideoAsync = async function() {
    try {
        await execPromise(`wpctl clear-default 2`);
    } catch (error) {
        console.error(`Failed to clear video device:`, error);
    }
};

})();