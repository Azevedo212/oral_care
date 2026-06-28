<?php
// ============================================================
// ORAL CARE – Configuração de conexão MySQL/PDO
// XAMPP padrão: usuário root e senha vazia.
// Altere aqui se seu MySQL usar outra senha.
// ============================================================

declare(strict_types=1);

const DB_HOST = 'localhost';
const DB_NAME = 'oral_care';
const DB_USER = 'root';
const DB_PASS = '';

function db(): PDO
{
    static $pdo = null;

    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = 'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4';
    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);

    return $pdo;
}
