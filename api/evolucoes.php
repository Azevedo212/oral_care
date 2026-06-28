<?php
require_once __DIR__ . '/_bootstrap.php';
require_login();

try {
    $pdo = db();

    if (metodo() === 'POST') {
        $data = json_input();
        required($data, ['id_paciente', 'id_dentista', 'data_atendimento']);

        $idPaciente = (int)$data['id_paciente'];
        $stmt = $pdo->prepare('SELECT id_prontuario FROM prontuario WHERE id_paciente=:id');
        $stmt->execute(['id' => $idPaciente]);
        $idProntuario = $stmt->fetchColumn();
        if (!$idProntuario) {
            $pdo->prepare('INSERT INTO prontuario (id_paciente) VALUES (:id)')->execute(['id' => $idPaciente]);
            $idProntuario = $pdo->lastInsertId();
        }

        $stmt = $pdo->prepare('INSERT INTO evolucao (id_prontuario, id_dentista, id_agendamento, queixa_principal, data_atendimento, diagnostico, prescricao, procedimento_realizado) VALUES (:id_prontuario, :id_dentista, :id_agendamento, :queixa, :data_atendimento, :diagnostico, :prescricao, :procedimento)');
        $stmt->execute([
            'id_prontuario' => (int)$idProntuario,
            'id_dentista' => (int)$data['id_dentista'],
            'id_agendamento' => !empty($data['id_agendamento']) ? (int)$data['id_agendamento'] : null,
            'queixa' => trim((string)($data['queixa_principal'] ?? '')),
            'data_atendimento' => str_replace('T', ' ', (string)$data['data_atendimento']),
            'diagnostico' => trim((string)($data['diagnostico'] ?? '')),
            'prescricao' => trim((string)($data['prescricao'] ?? '')),
            'procedimento' => trim((string)($data['procedimento_realizado'] ?? '')),
        ]);

        json_response(['success' => true, 'message' => 'Evolução registrada.', 'id_evolucao' => (int)$pdo->lastInsertId()]);
    }

    if (metodo() === 'PUT') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID da evolução não informado.'], 422);

        $data = json_input();
        required($data, ['id_prontuario']);

        $stmt = $pdo->prepare('SELECT id_evolucao FROM evolucao WHERE id_evolucao=:id');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            json_response(['success' => false, 'message' => 'Evolução não encontrada.'], 404);
        }

        $stmt = $pdo->prepare('UPDATE evolucao
            SET queixa_principal=:queixa_principal,
                diagnostico=:diagnostico,
                procedimento_realizado=:procedimento_realizado,
                prescricao=:prescricao
            WHERE id_evolucao=:id AND id_prontuario=:id_prontuario');
        $stmt->execute([
            'queixa_principal' => trim((string)($data['queixa_principal'] ?? '')),
            'diagnostico' => trim((string)($data['diagnostico'] ?? '')),
            'procedimento_realizado' => trim((string)($data['procedimento_realizado'] ?? '')),
            'prescricao' => trim((string)($data['prescricao'] ?? '')),
            'id' => $id,
            'id_prontuario' => (int)$data['id_prontuario'],
        ]);

        json_response(['success' => true, 'message' => 'Evolução atualizada.']);
    }

    if (metodo() === 'DELETE') {
        $id = query_id();
        if (!$id) json_response(['success' => false, 'message' => 'ID da evolução não informado.'], 422);

        $stmt = $pdo->prepare('SELECT id_evolucao FROM evolucao WHERE id_evolucao=:id');
        $stmt->execute(['id' => $id]);
        if (!$stmt->fetch()) {
            json_response(['success' => false, 'message' => 'Evolução não encontrada.'], 404);
        }

        $pdo->beginTransaction();
        $pdo->prepare('DELETE FROM odontograma WHERE id_evolucao=:id')->execute(['id' => $id]);
        $pdo->prepare('DELETE FROM evolucao WHERE id_evolucao=:id')->execute(['id' => $id]);
        $pdo->commit();

        json_response(['success' => true, 'message' => 'Evolução excluída.']);
    }

    json_response(['success' => false, 'message' => 'Método não permitido.'], 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    json_response(['success' => false, 'message' => 'Erro: ' . $e->getMessage()], 500);
}
