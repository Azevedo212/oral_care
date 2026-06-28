<?php
require_once __DIR__ . '/../_bootstrap.php';

json_response([
    'success' => true,
    'usuario' => $_SESSION['usuario'] ?? null,
]);
