<?php
// ============================================================
// ORAL CARE – Bootstrap das APIs
// ============================================================

declare(strict_types=1);

session_start();

require_once __DIR__ . '/../config/database.php';

header('Content-Type: application/json; charset=utf-8');

function json_response(array $payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_response(['success' => false, 'message' => 'JSON inválido.'], 400);
    }

    return $data;
}

function require_login(): array
{
    if (empty($_SESSION['usuario'])) {
        json_response(['success' => false, 'message' => 'Sessão expirada. Faça login novamente.'], 401);
    }

    return $_SESSION['usuario'];
}

function only_digits(?string $value): string
{
    return preg_replace('/\D+/', '', (string)$value) ?? '';
}

function bool_to_status(bool|int|string|null $value): string
{
    if ($value === true || $value === 1 || $value === '1' || $value === 'Ativo' || $value === 'ATIVO') {
        return 'Ativo';
    }
    return 'Inativo';
}

function status_to_bool(mixed $value): int
{
    if ($value === true || $value === 1 || $value === '1' || $value === 'Ativo' || $value === 'ATIVO') {
        return 1;
    }
    return 0;
}

function sexo_to_db(?string $sexo): ?string
{
    $sexo = trim((string)$sexo);
    $map = [
        'Masculino' => 'M',
        'Feminino'  => 'F',
        'Outro'     => 'O',
        'M'         => 'M',
        'F'         => 'F',
        'O'         => 'O',
    ];

    return $map[$sexo] ?? null;
}

function status_agendamento_to_db(?string $status): string
{
    $status = trim((string)$status);
    $map = [
        'Pendente'   => 'AGENDADO',
        'Agendado'   => 'AGENDADO',
        'AGENDADO'   => 'AGENDADO',
        'Confirmado' => 'CONFIRMADO',
        'CONFIRMADO' => 'CONFIRMADO',
        'Realizado'  => 'REALIZADO',
        'REALIZADO'  => 'REALIZADO',
        'Cancelado'  => 'CANCELADO',
        'CANCELADO'  => 'CANCELADO',
        'Falta'      => 'FALTA',
        'FALTA'      => 'FALTA',
    ];

    return $map[$status] ?? 'AGENDADO';
}

function status_agendamento_to_front(?string $status): string
{
    $map = [
        'AGENDADO'   => 'Pendente',
        'CONFIRMADO' => 'Confirmado',
        'REALIZADO'  => 'Realizado',
        'CANCELADO'  => 'Cancelado',
        'FALTA'      => 'Falta',
    ];

    return $map[(string)$status] ?? 'Pendente';
}

function required(array $data, array $fields): void
{
    foreach ($fields as $field) {
        if (!isset($data[$field]) || trim((string)$data[$field]) === '') {
            json_response(['success' => false, 'message' => "Campo obrigatório ausente: {$field}."], 422);
        }
    }
}

function metodo(): string
{
    return strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
}

function query_id(): ?int
{
    if (!isset($_GET['id']) || $_GET['id'] === '') {
        return null;
    }
    return (int)$_GET['id'];
}
