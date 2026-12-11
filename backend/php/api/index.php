<?php
declare(strict_types=1);

/**
 * BILL & PAYMENT MANAGER — REST/AJAX endpoint (PHP 8.0+, PDO MySQL)
 *
 * GET  index.php?action=bootstrap
 * POST index.php?action=saveBill        body: JSON bill
 * POST index.php?action=deleteBill      body: {"id": "..."}
 * POST index.php?action=saveCustomer / deleteCustomer / saveSettings / saveAsset / deleteAsset / import / reset
 */

$config = require __DIR__ . '/../config/config.php';
require __DIR__ . '/../classes/Database.php';
require __DIR__ . '/../classes/Repositories.php';
require __DIR__ . '/../classes/BillController.php';

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: ' . $config['cors_origin']);
header('Access-Control-Allow-Headers: Content-Type, X-API-Key');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function respond(int $code, array $payload): void
{
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($config['api_key'] !== '' && ($_SERVER['HTTP_X_API_KEY'] ?? '') !== $config['api_key']) {
    respond(401, ['ok' => false, 'error' => 'Unauthorized']);
}

$action = preg_replace('/[^a-zA-Z]/', '', (string)($_GET['action'] ?? ''));
$raw = file_get_contents('php://input');
$body = $raw !== '' ? json_decode($raw, true) : [];
if ($raw !== '' && !is_array($body)) {
    respond(400, ['ok' => false, 'error' => 'JSON tidak valid']);
}
if ($action !== 'bootstrap' && $_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(405, ['ok' => false, 'error' => 'Gunakan metode POST']);
}

try {
    $db = Database::connect($config['db']);
    $controller = new BillController($db);
    respond(200, ['ok' => true, 'data' => $controller->handle($action, $body ?? [])]);
} catch (InvalidArgumentException $e) {
    respond(422, ['ok' => false, 'error' => $e->getMessage()]);
} catch (Throwable $e) {
    error_log('[BPM] ' . $e->getMessage());
    respond(500, ['ok' => false, 'error' => 'Terjadi kesalahan server']);
}
