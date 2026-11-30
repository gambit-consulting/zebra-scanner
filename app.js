(function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Hardware barcode scanner (laser / imager via DataWedge keystroke output)
  // ---------------------------------------------------------------------------
  // DataWedge "Keystroke output" types the barcode followed by ENTER. When the
  // live input has focus we read its value; otherwise keystrokes are collected
  // globally so a scan is never lost (e.g. after tapping the NFC button).

  var scanInput = document.getElementById('scan-input');
  var scanResult = document.getElementById('scan-result');
  var scanTime = document.getElementById('scan-time');
  var scanCount = document.getElementById('scan-count');
  var scanHistory = document.getElementById('scan-history');
  var scanForm = document.getElementById('scan-form');

  var KEY_GAP_MS = 100; // max gap between scanner keystrokes when typed globally
  var buffer = '';
  var lastKeyTime = 0;
  var count = 0;

  function handleScan(value) {
    value = value.trim();
    if (!value) return;
    var now = new Date();
    count += 1;
    scanResult.value = value;
    scanTime.value = now.toLocaleString();
    scanCount.value = count;
    scanHistory.value = now.toLocaleTimeString() + '  ' + value + '\n' + scanHistory.value;
    scanInput.value = '';
  }

  scanForm.addEventListener('submit', function (e) { e.preventDefault(); });
  scanForm.addEventListener('reset', function () {
    count = 0;
    setTimeout(function () { scanCount.value = 0; scanInput.focus(); }, 0);
  });

  scanInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleScan(scanInput.value);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.target === scanInput) return;
    var tag = e.target && e.target.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA') && !e.target.readOnly) return;

    var now = Date.now();
    if (now - lastKeyTime > KEY_GAP_MS) buffer = '';
    lastKeyTime = now;

    if (e.key === 'Enter') {
      if (buffer) {
        e.preventDefault();
        handleScan(buffer);
        buffer = '';
      }
    } else if (e.key.length === 1) {
      buffer += e.key;
    }
  });

  // ---------------------------------------------------------------------------
  // NFC (Web NFC – Chrome on Android, HTTPS only)
  // ---------------------------------------------------------------------------
  var WRITE_DELAY_MS = 5000;
  var WRITE_TIMEOUT_MS = 15000;
  var WRITE_TEXT = 'success';

  var nfcStart = document.getElementById('nfc-start');
  var nfcId = document.getElementById('nfc-id');
  var nfcData = document.getElementById('nfc-data');
  var nfcWrite = document.getElementById('nfc-write');
  var nfcLog = document.getElementById('nfc-log');

  var reader = null;
  var busy = false; // true while waiting for / performing the delayed write

  function log(msg) {
    nfcLog.textContent = new Date().toLocaleTimeString() + '  ' + msg + '\n' + nfcLog.textContent;
  }

  function toHex(dataView) {
    var out = [];
    for (var i = 0; i < dataView.byteLength; i++) {
      out.push(dataView.getUint8(i).toString(16).padStart(2, '0'));
    }
    return out.join(' ');
  }

  function decodeRecord(record) {
    var data = record.data;
    try {
      switch (record.recordType) {
        case 'text':
          return new TextDecoder(record.encoding || 'utf-8').decode(data);
        case 'url':
        case 'absolute-url':
          return new TextDecoder().decode(data);
        case 'mime':
          if (/^text\/|json/.test(record.mediaType || '')) return new TextDecoder().decode(data);
          return toHex(data);
        case 'empty':
          return '';
        default:
          return data ? toHex(data) : '';
      }
    } catch (err) {
      return data ? toHex(data) : '';
    }
  }

  function describeMessage(message) {
    if (!message.records.length) return '(no NDEF records)';
    return message.records.map(function (r, i) {
      var type = r.recordType + (r.mediaType ? ' (' + r.mediaType + ')' : '');
      return '#' + (i + 1) + ' [' + type + '] ' + decodeRecord(r);
    }).join('\n');
  }

  function scheduleWrite() {
    busy = true;
    nfcWrite.value = 'Keep tag in place, writing in ' + WRITE_DELAY_MS / 1000 + ' s…';
    setTimeout(function () {
      var text = WRITE_TEXT + ' ' + new Date().toISOString();
      var controller = new AbortController();
      var timer = setTimeout(function () { controller.abort(); }, WRITE_TIMEOUT_MS);
      nfcWrite.value = 'Writing…';
      reader.write({ records: [{ recordType: 'text', data: text }] }, { signal: controller.signal })
        .then(function () {
          nfcWrite.value = 'Written: ' + text;
          log('Write OK: ' + text);
        })
        .catch(function (err) {
          nfcWrite.value = 'Write failed: ' + err.name + ' – ' + err.message;
          log('Write failed: ' + err.name + ' – ' + err.message);
        })
        .then(function () {
          clearTimeout(timer);
          // Ignore the read event triggered by the freshly written tag.
          setTimeout(function () { busy = false; }, 1000);
        });
    }, WRITE_DELAY_MS);
  }

  function startNfc() {
    if (!('NDEFReader' in window)) {
      log('Web NFC is not supported. Use Chrome on Android and open the page over HTTPS.');
      return;
    }
    reader = new NDEFReader();
    reader.scan().then(function () {
      nfcStart.disabled = true;
      nfcStart.textContent = 'NFC active';
      log('NFC scan started – tap a tag.');
    }).catch(function (err) {
      log('NFC scan failed: ' + err.name + ' – ' + err.message);
    });

    reader.addEventListener('readingerror', function () {
      log('Tag detected but could not be read (not NDEF formatted?).');
    });

    reader.addEventListener('reading', function (event) {
      if (busy) return;
      nfcId.value = event.serialNumber || '(not available)';
      nfcData.value = describeMessage(event.message);
      log('Read tag ' + nfcId.value);
      scheduleWrite();
    });
  }

  nfcStart.addEventListener('click', startNfc);
})();
