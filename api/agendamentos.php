<?php
require_once __DIR__ . '/_bootstrap.php';
$usuarioLogado = require_login();

function listar_agendamentos(): array
{
    $sql = "SELECT a.*, p.nome AS paciente_nome, d.nome AS dentista_nome, tp.nome AS procedimento_nome,
                   TIMESTAMPDIFF(MINUTE, a.data_hora_inicio, a.data_hora_fim) AS duracao
            FROM agendamento a
            INNER JOIN paciente p ON p.id_paciente = a.id_paciente
            INNER JOIN dentista d ON d.id_dentista = a.id_dentista
            LEFT JOIN tipo_procedimento tp ON tp.id_tipo_procedimento = a.id_tipo_procedimento
            ORDER BY a.data_hora_inicio DESC";
    $rows = db()->query($sql)->fetchAll();
    return array_map(function ($r) {
        $inicio = new DateTime($r['data_hora_inicio']);
        return [
            'id' => (int)$r['id_agendamento'],
            'id_agendamento' => (int)$r['id_agendamento'],
            'id_dentista' => (int)$r['id_dentista'],
            'id_usuario' => (int)$r['id_usuario'],
            'id_tipo_procedimento' => $r['id_tipo_procedimento'] !== null ? (int)$r['id_tipo_procedimento'] : null,
            'id_procedimento' => $r['id_tipo_procedimento'] !== null ? (int)$r['id_tipo_procedimento'] : null,
            'id_paciente' => (int)$r['id_paciente'],
            'data_hora_inicio' => $r['data_hora_inicio'],
            'data_hora_fim' => $r['data_hora_fim'],
            'data' => $inicio->format('Y-m-d'),
            'hora' => $inicio->format('H:i'),
            'duracao' => (int)$r['duracao'],
            'status' => status_agendamento_to_front($r['status']),
            'status_db' => $r['status'],
            'observacoes' => $r['observacoes'],
            'paciente_nome' => $r['paciente_nome'],
            'dentista_nome' => $r['dentista_nome'],
            'procedimento_nome' => $r['procedimento_nome'],
        ];
    }, $rows);
}

function calcular_inicio_fim(array $data): array
{
    $dataConsulta = trim((string)($data['data'] ?? ''));
    $hora = trim((string)($data['hora'] ?? ''));
    $duracao = (int)($data['duracao'] ?? $data['duracao_minutos'] ?? 0);

    if ($dataConsulta === '' || $hora === '') {
        json_response(['success' => false, 'message' => 'Informe data e horário.'], 422);
    }
    if ($duracao <= 0) {
        $duracao = 30;
    }

    $inicio = new DateTime($dataConsulta . ' ' . $hora . ':00');
    $fim = clone $inicio;
    $fim->modify('+' . $duracao . ' minutes');
    return [$inicio->format('Y-m-d H:i:s'), $fim->format('Y-m-d H:i:s')];
}

try {
    $pdo = db();
    if (metodo() === 'GET') {
        json_response(['success' => true, 'data' => listar_agendamentos()]);
    }

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['id_paciente', 'id_dentista']);
        [$inicio, $fim] = calcular_inicio_fim($data);
        $stmt = $pdo->prepare('INSERT INTO agendamento (id_dentista, id_usuario, id_tipo_procedimento, id_paciente, data_hora_inicio, data_hora_fim, status, observacoes) VALUES (:id_dentista, :id_usuario, :id_tipo_procedimento, :id_paciente, :inicio, :fim, :status, :observacoes)');
        $stmt->execute([
            'id_dentista' => (int)$data['id_dentista'],
            'id_usuario' => (int)$usuarioLogado['id_usuario'],
            'id_tipo_procedimento' => !empty($data['id_tipo_procedimento']) ? (int)$data['id_tipo_procedimento'] : (!empty($data['id_procedimento']) ? (int)$data['id_procedimento'] : null),
            'id_paciente' => (int)$data['id_paciente'],
            'inicio' => $inicio,
            'fim' => $fim,
            'status' => status_agendamento_to_db($data['status'] ?? 'Pendente'),
            'observacoes' => trim((string)($data['observacoes'] ?? '')),
        ]);
        json_response(['success' => true, 'message' => 'Consulta agendada.', 'data' => listar_agendamentos()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $data = json_input();
        required($data, ['id_paciente', 'id_dentista']);
        [$inicio, $fim] = calcular_inicio_fim($data);
        $stmt = $pdo->prepare('UPDATE agendamento SET id_dentista=:id_dentista, id_tipo_procedimento=:id_tipo_procedimento, id_paciente=:id_paciente, data_hora_inicio=:inicio, data_hora_fim=:fim, status=:status, observacoes=:observacoes WHERE id_agendamento=:id');
        $stmt->execute([
            'id_dentista' => (int)$data['id_dentista'],
            'id_tipo_procedimento' => !empty($data['id_tipo_procedimento']) ? (int)$data['id_tipo_procedimento'] : (!empty($data['id_procedimento']) ? (int)$data['id_procedimento'] : null),
            'id_paciente' => (int)$data['id_paciente'],
            'inicio' => $inicio,
            'fim' => $fim,
            'status' => status_agendamento_to_db($data['status'] ?? 'Pendente'),
            'observacoes' => trim((string)($data['observacoes'] ?? '')),
            'id' => $id,
        ]);
        json_response(['success' => true, 'message' => 'Consulta atualizada.', 'data' => listar_agendamentos()]);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID não informado.'], 422);
        $uso = $pdo->prepare('SELECT COUNT(*) FROM evolucao WHERE id_agendamento=:id');
        $uso->execute(['id' => $id]);
        if ((int)$uso->fetchColumn() > 0) {
            json_response(['success' => false, 'message' => 'Não é possível excluir: consulta vinculada a evolução clínica.'], 409);
        }
        $pdo->prepare('DELETE FROM agendamento WHERE id_agendamento=:id')->execute(['id' => $id]);
        json_response(['success' => true, 'message' => 'Consulta excluída.', 'data' => listar_agendamentos()]);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
