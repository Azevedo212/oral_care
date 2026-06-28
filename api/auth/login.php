<?php
require_once __DIR__ . '/../_bootstrap.php';

if (metodo() !== 'POST') {
    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
}

$data = json_input();
$login = trim((string)($data['login'] ?? $data['email'] ?? ''));
$senha = (string)($data['senha'] ?? '');

if ($login === '' || $senha === '') {
    json_response(['success' => false, 'message' => 'Informe login e senha.'], 422);
}

$sql = "SELECT u.id_usuario, u.id_perfil, u.nome, u.login, u.senha_hash, u.ativo, p.nome AS perfil_nome
        FROM usuario u
        INNER JOIN perfil p ON p.id_perfil = u.id_perfil
        WHERE u.login = :login
        LIMIT 1";
$stmt = db()->prepare($sql);
$stmt->execute(['login' => $login]);
$user = $stmt->fetch();

if (!$user || !(int)$user['ativo'] || !password_verify($senha, $user['senha_hash'])) {
    json_response(['success' => false, 'message' => 'Login ou senha incorretos.'], 401);
}

$_SESSION['usuario'] = [
    'id_usuario'  => (int)$user['id_usuario'],
    'id_perfil'   => (int)$user['id_perfil'],
    'nome'        => $user['nome'],
    'login'       => $user['login'],
    'perfil_nome' => $user['perfil_nome'],
];

json_response(['success' => true, 'usuario' => $_SESSION['usuario']]);
