<?php
/**
 * Konfigurasi database — sesuaikan dengan server Anda.
 */
return [
    'db' => [
        'host'     => getenv('DB_HOST') ?: '127.0.0.1',
        'port'     => getenv('DB_PORT') ?: '3306',
        'name'     => getenv('DB_NAME') ?: 'bill_payment_manager',
        'user'     => getenv('DB_USER') ?: 'root',
        'pass'     => getenv('DB_PASS') ?: '',
        'charset'  => 'utf8mb4',
    ],
    // Izinkan origin lain (misal saat frontend dijalankan terpisah). '*' untuk semua.
    'cors_origin' => '*',
    // Opsional: token sederhana. Jika diisi, kirim header "X-API-Key".
    'api_key' => '',
];
