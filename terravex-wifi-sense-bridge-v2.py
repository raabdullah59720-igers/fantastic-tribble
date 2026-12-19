#!/usr/bin/env python3
"""TERRAVEX WIFI-SENSE APEX local bridge; loopback-only, standard-library runtime."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from collections import deque
import json, os, secrets, subprocess, threading, time, hmac

HOST = os.environ.get('TVX_BRIDGE_HOST', '127.0.0.1')
PORT = int(os.environ.get('TVX_BRIDGE_PORT', '8766'))
TOKEN = os.environ.get('TVX_BRIDGE_TOKEN') or secrets.token_urlsafe(24)
MAX_BODY = 65536
LOCK = threading.Lock()
SAMPLES = deque(maxlen=300)
COUNT = 0


def wlan_status():
    result = {'interface_name': None, 'ssid': None, 'channel': None,
              'band_estimate': None, 'frequency_mhz_estimate': None,
              'signal_percent': None, 'radio_type': None}
    if os.name != 'nt':
        result['interface_name'] = 'Windows WLAN diagnostics unavailable on this host'
        return result
    try:
        proc = subprocess.run(['netsh', 'wlan', 'show', 'interfaces'], capture_output=True,
                              text=True, timeout=3,
                              creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        current = None
        for line in (proc.stdout or '').splitlines():
            if ':' not in line:
                continue
            label, value = line.strip().split(':', 1)
            key = label.strip().lower()
            value = value.strip()
            if key == 'name' and not result['interface_name']:
                result['interface_name'] = value
            elif key == 'ssid' and not result['ssid'] and value:
                result['ssid'] = value
            elif key == 'channel' and not result['channel']:
                try: result['channel'] = int(value)
                except ValueError: pass
            elif key == 'signal' and not result['signal_percent']:
                try: result['signal_percent'] = max(0, min(100, int(value.replace('%', '').strip())))
                except ValueError: pass
            elif key in ('radio type', 'radio type') and not result['radio_type']:
                result['radio_type'] = value
        ch = result['channel']
        radio = (result['radio_type'] or '').lower()
        if isinstance(ch, int):
            if ch == 14:
                result['band_estimate'], result['frequency_mhz_estimate'] = '2.4 GHz', 2484
            elif 1 <= ch <= 13:
                if 'ax' in radio or 'be' in radio:
                    result['band_estimate'] = '2.4/6 GHz ambiguous from channel alone'
                else:
                    result['band_estimate'] = '2.4 GHz (channel-derived estimate)'
                    result['frequency_mhz_estimate'] = 2407 + 5 * ch
            elif 32 <= ch <= 177:
                if 'ax' in radio or 'be' in radio:
                    result['band_estimate'] = '5/6 GHz ambiguous from channel alone'
                else:
                    result['band_estimate'] = '5 GHz (channel-derived estimate)'
                    result['frequency_mhz_estimate'] = 5000 + 5 * ch
            elif 178 <= ch <= 233 and ('ax' in radio or 'be' in radio):
                result['band_estimate'] = '6 GHz (channel-derived estimate)'
                result['frequency_mhz_estimate'] = 5950 + 5 * ch
            else:
                result['band_estimate'] = 'Band not resolved'
        if result['ssid'] is None:
            result['ssid'] = 'No connected Wi-Fi SSID detected'
        if result['interface_name'] is None:
            result['interface_name'] = 'No WLAN interface reported'
    except Exception as exc:
        result['interface_name'] = 'WLAN query failed: ' + type(exc).__name__
    return result


def allowed_origin(origin):
    if not origin:
        return True
    parsed = urlparse(origin)
    host = (parsed.hostname or '').lower()
    if parsed.scheme not in ('https', 'http'):
        return False
    return (host in ('localhost', '127.0.0.1')) or (parsed.scheme == 'https' and host.endswith('.github.io'))


class Handler(BaseHTTPRequestHandler):
    server_version = 'TVX-WIFI-SENSE-APEX/2.0'

    def _headers(self, origin=None):
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if origin and allowed_origin(origin):
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, X-Bridge-Token')
            self.send_header('Access-Control-Allow-Private-Network', 'true')

    def _send(self, code, obj):
        body = json.dumps(obj, separators=(',', ':')).encode('utf-8')
        origin = self.headers.get('Origin', '')
        self.send_response(code)
        self._headers(origin)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _auth(self):
        origin = self.headers.get('Origin', '')
        if not allowed_origin(origin):
            self._send(403, {'error': 'origin_not_allowed'})
            return False
        supplied = self.headers.get('X-Bridge-Token', '')
        if not hmac.compare_digest(supplied, TOKEN):
            self._send(401, {'error': 'pairing_key_required_or_invalid'})
            return False
        return True

    def do_OPTIONS(self):
        origin = self.headers.get('Origin', '')
        if not allowed_origin(origin):
            self.send_response(403); self.send_header('Content-Length', '0'); self.end_headers(); return
        self.send_response(204)
        self._headers(origin)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == '/health':
            return self._send(200, {'ok': True, 'service': 'terravex-wifi-csi-bridge', 'version': '2.0.0'})
        if not self._auth():
            return
        if path == '/api/status':
            wlan = wlan_status()
            with LOCK:
                latest = SAMPLES[-1] if SAMPLES else None
                sample_count = COUNT
            age = (time.time() * 1000 - latest['timestamp']) / 1000 if latest else None
            ready = latest is not None and 0 <= age <= 12
            return self._send(200, {'service': 'terravex-wifi-csi-bridge', 'version': '2.0.0',
                                    'host': f'{HOST}:{PORT}', **wlan,
                                    'csi_ready': ready, 'csi_source': latest.get('source') if ready else None,
                                    'csi_age_seconds': round(age, 2) if age is not None else None,
                                    'sample_count': sample_count})
        if path == '/api/csi/recent':
            qs = parse_qs(urlparse(self.path).query)
            try: after = max(0, int(qs.get('after', ['0'])[0]))
            except (TypeError, ValueError): return self._send(400, {'error': 'invalid_after_sequence'})
            cutoff = int(time.time() * 1000) - 12000
            with LOCK:
                data = [x.copy() for x in SAMPLES if x['seq'] > after and cutoff <= x['timestamp'] <= int(time.time() * 1000) + 5000]
                latest = SAMPLES[-1] if SAMPLES else None
                count = COUNT
            age = (time.time() * 1000 - latest['timestamp']) / 1000 if latest else None
            ready = latest is not None and 0 <= age <= 12
            return self._send(200, {'count': count, 'samples': data, 'csi_ready': ready,
                                    'csi_age_seconds': round(age, 2) if age is not None else None})
        return self._send(404, {'error': 'not_found'})

    def do_POST(self):
        global COUNT
        if not self._auth():
            return
        if urlparse(self.path).path != '/api/csi':
            return self._send(404, {'error': 'not_found'})
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if size < 2 or size > MAX_BODY:
                return self._send(413, {'error': 'invalid_body_size'})
            obj = json.loads(self.rfile.read(size))
            amplitudes = obj.get('amplitude')
            if not isinstance(amplitudes, list) or not 4 <= len(amplitudes) <= 512:
                return self._send(400, {'error': 'amplitude_must_contain_4_to_512_values'})
            clean = []
            for value in amplitudes:
                if isinstance(value, bool) or not isinstance(value, (int, float)):
                    continue
                value = float(value)
                if abs(value) < 1e9:
                    clean.append(value)
            if len(clean) < 4:
                return self._send(400, {'error': 'insufficient_valid_amplitude_values'})
            timestamp = obj.get('timestamp')
            now_ms = int(time.time() * 1000)
            if timestamp is None:
                timestamp = now_ms
            elif isinstance(timestamp, bool) or not isinstance(timestamp, (int, float)):
                return self._send(400, {'error': 'timestamp_must_be_unix_epoch_milliseconds'})
            try:
                timestamp = int(timestamp)
            except (ValueError, OverflowError):
                return self._send(400, {'error': 'invalid_timestamp'})
            if timestamp < now_ms - 12000 or timestamp > now_ms + 5000:
                return self._send(400, {'error': 'timestamp_outside_freshness_window'})
            source = str(obj.get('source') or 'unspecified CSI collector')[:80]
            with LOCK:
                COUNT += 1
                sample = {'seq': COUNT, 'timestamp': int(timestamp), 'amplitude': clean,
                          'source': source}
                SAMPLES.append(sample)
            return self._send(202, {'accepted': True, 'seq': COUNT})
        except (ValueError, TypeError, json.JSONDecodeError):
            return self._send(400, {'error': 'invalid_json_or_fields'})

    def log_message(self, fmt, *args):
        print('[WIFI-SENSE bridge] ' + (fmt % args), flush=True)


if __name__ == '__main__':
    print('TERRAVEX WIFI-SENSE APEX local bridge')
    print(f'Listening only on http://{HOST}:{PORT}')
    print('LOCAL BRIDGE PAIRING KEY (paste into the panel; not your Wi-Fi password):')
    print(TOKEN, flush=True)
    print('Wi-Fi metadata is diagnostic only. Real CSI requires a separate compatible adapter/collector.', flush=True)
    try:
        ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
    except KeyboardInterrupt:
        print('\nBridge stopped.')
