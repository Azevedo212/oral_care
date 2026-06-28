-- ============================================================
-- ORAL CARE – Banco de Dados Corrigido para o Front-end Integrado
-- MySQL / MariaDB – XAMPP
-- Login inicial: admin@oralcare.com / 123456
-- ============================================================

CREATE DATABASE IF NOT EXISTS oral_care
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE oral_care;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS odontograma;
DROP TABLE IF EXISTS evolucao;
DROP TABLE IF EXISTS prontuario;
DROP TABLE IF EXISTS agendamento;
DROP TABLE IF EXISTS tipo_procedimento;
DROP TABLE IF EXISTS dentista_especialidade;
DROP TABLE IF EXISTS dentista;
DROP TABLE IF EXISTS especialidade;
DROP TABLE IF EXISTS paciente;
DROP TABLE IF EXISTS endereco;
DROP TABLE IF EXISTS usuario;
DROP TABLE IF EXISTS perfil;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE perfil (
  id_perfil   INT          NOT NULL AUTO_INCREMENT,
  nome        VARCHAR(50)  NOT NULL UNIQUE,
  descricao   VARCHAR(255),
  PRIMARY KEY (id_perfil)
) ENGINE=InnoDB;

CREATE TABLE usuario (
  id_usuario  INT          NOT NULL AUTO_INCREMENT,
  id_perfil   INT          NOT NULL,
  nome        VARCHAR(100) NOT NULL,
  login       VARCHAR(50)  NOT NULL UNIQUE,
  senha_hash  VARCHAR(255) NOT NULL,
  ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id_usuario),
  CONSTRAINT fk_usuario_perfil FOREIGN KEY (id_perfil)
    REFERENCES perfil (id_perfil)
) ENGINE=InnoDB;

CREATE TABLE endereco (
  id_endereco INT          NOT NULL AUTO_INCREMENT,
  bairro      VARCHAR(100),
  numero      VARCHAR(10),
  logradouro  VARCHAR(150) NOT NULL,
  cidade      VARCHAR(100) NOT NULL,
  estado      CHAR(2)      NOT NULL,
  cep         CHAR(8)      NOT NULL,
  PRIMARY KEY (id_endereco)
) ENGINE=InnoDB;

CREATE TABLE paciente (
  id_paciente     INT          NOT NULL AUTO_INCREMENT,
  id_endereco     INT,
  nome            VARCHAR(150) NOT NULL,
  cpf             CHAR(11)     NOT NULL UNIQUE,
  data_nascimento DATE         NOT NULL,
  sexo            ENUM('M','F','O') NOT NULL,
  telefone        VARCHAR(20),
  email           VARCHAR(150),
  observacoes     VARCHAR(500),
  ativo           BOOLEAN      NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id_paciente),
  CONSTRAINT fk_paciente_endereco FOREIGN KEY (id_endereco)
    REFERENCES endereco (id_endereco)
) ENGINE=InnoDB;

CREATE TABLE especialidade (
  id_especialidade INT          NOT NULL AUTO_INCREMENT,
  nome             VARCHAR(100) NOT NULL UNIQUE,
  descricao        VARCHAR(255),
  PRIMARY KEY (id_especialidade)
) ENGINE=InnoDB;

CREATE TABLE dentista (
  id_dentista INT          NOT NULL AUTO_INCREMENT,
  id_usuario  INT          NOT NULL UNIQUE,
  nome        VARCHAR(150) NOT NULL,
  cpf         CHAR(11)     NOT NULL UNIQUE,
  cro         VARCHAR(20)  NOT NULL UNIQUE,
  telefone    VARCHAR(20),
  ativo       BOOLEAN      NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id_dentista),
  CONSTRAINT fk_dentista_usuario FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario)
) ENGINE=InnoDB;

CREATE TABLE dentista_especialidade (
  id_especialidade INT NOT NULL,
  id_dentista      INT NOT NULL,
  PRIMARY KEY (id_especialidade, id_dentista),
  CONSTRAINT fk_de_especialidade FOREIGN KEY (id_especialidade)
    REFERENCES especialidade (id_especialidade),
  CONSTRAINT fk_de_dentista FOREIGN KEY (id_dentista)
    REFERENCES dentista (id_dentista)
) ENGINE=InnoDB;

CREATE TABLE tipo_procedimento (
  id_tipo_procedimento INT          NOT NULL AUTO_INCREMENT,
  id_especialidade     INT,
  nome                 VARCHAR(150) NOT NULL,
  duracao_minutos      INT,
  PRIMARY KEY (id_tipo_procedimento),
  CONSTRAINT fk_tp_especialidade FOREIGN KEY (id_especialidade)
    REFERENCES especialidade (id_especialidade)
) ENGINE=InnoDB;

CREATE TABLE agendamento (
  id_agendamento       INT      NOT NULL AUTO_INCREMENT,
  id_dentista          INT      NOT NULL,
  id_usuario           INT      NOT NULL,
  id_tipo_procedimento INT,
  id_paciente          INT      NOT NULL,
  data_hora_inicio     DATETIME NOT NULL,
  data_hora_fim        DATETIME NOT NULL,
  status               ENUM('AGENDADO','CONFIRMADO','REALIZADO','CANCELADO','FALTA')
                         NOT NULL DEFAULT 'AGENDADO',
  observacoes          VARCHAR(500),
  PRIMARY KEY (id_agendamento),
  CONSTRAINT fk_ag_dentista     FOREIGN KEY (id_dentista)
    REFERENCES dentista (id_dentista),
  CONSTRAINT fk_ag_usuario      FOREIGN KEY (id_usuario)
    REFERENCES usuario (id_usuario),
  CONSTRAINT fk_ag_tipo_proc    FOREIGN KEY (id_tipo_procedimento)
    REFERENCES tipo_procedimento (id_tipo_procedimento),
  CONSTRAINT fk_ag_paciente     FOREIGN KEY (id_paciente)
    REFERENCES paciente (id_paciente)
) ENGINE=InnoDB;

CREATE TABLE prontuario (
  id_prontuario INT      NOT NULL AUTO_INCREMENT,
  id_paciente   INT      NOT NULL UNIQUE,
  criado_em     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id_prontuario),
  CONSTRAINT fk_pront_paciente FOREIGN KEY (id_paciente)
    REFERENCES paciente (id_paciente)
) ENGINE=InnoDB;

CREATE TABLE evolucao (
  id_evolucao            INT      NOT NULL AUTO_INCREMENT,
  id_prontuario          INT      NOT NULL,
  id_dentista            INT      NOT NULL,
  id_agendamento         INT,
  queixa_principal       TEXT,
  data_atendimento       DATETIME NOT NULL,
  diagnostico            TEXT,
  prescricao             TEXT,
  procedimento_realizado TEXT,
  PRIMARY KEY (id_evolucao),
  CONSTRAINT fk_evol_prontuario  FOREIGN KEY (id_prontuario)
    REFERENCES prontuario (id_prontuario),
  CONSTRAINT fk_evol_dentista    FOREIGN KEY (id_dentista)
    REFERENCES dentista (id_dentista),
  CONSTRAINT fk_evol_agendamento FOREIGN KEY (id_agendamento)
    REFERENCES agendamento (id_agendamento)
) ENGINE=InnoDB;

CREATE TABLE odontograma (
  id_odontograma INT          NOT NULL AUTO_INCREMENT,
  id_evolucao    INT          NOT NULL,
  condicao       VARCHAR(100),
  face           VARCHAR(10),
  numero_dente   INT          NOT NULL,
  observacao     VARCHAR(500),
  PRIMARY KEY (id_odontograma),
  CONSTRAINT fk_odont_evolucao FOREIGN KEY (id_evolucao)
    REFERENCES evolucao (id_evolucao)
) ENGINE=InnoDB;

INSERT INTO perfil (id_perfil, nome, descricao) VALUES
  (1, 'ADMINISTRADOR', 'Acesso total ao sistema'),
  (2, 'DENTISTA', 'Acesso a prontuários e própria agenda'),
  (3, 'RECEPCIONISTA', 'Acesso a agendamentos e cadastro de pacientes');

INSERT INTO usuario (id_usuario, id_perfil, nome, login, senha_hash, ativo) VALUES
  (1, 1, 'Administrador', 'admin@oralcare.com', '$2y$12$bxXbzdNkfDrq7zbNBI3RMe5DTJ0ZEEIpJ13Fg9.Zo0Mu7ZMmpgY3.', TRUE),
  (2, 2, 'Dr. Paulo Henrique', 'paulo@oralcare.com', '$2y$12$bxXbzdNkfDrq7zbNBI3RMe5DTJ0ZEEIpJ13Fg9.Zo0Mu7ZMmpgY3.', TRUE),
  (3, 2, 'Dra. Beatriz Alves', 'beatriz@oralcare.com', '$2y$12$bxXbzdNkfDrq7zbNBI3RMe5DTJ0ZEEIpJ13Fg9.Zo0Mu7ZMmpgY3.', TRUE),
  (4, 3, 'Recepção', 'recepcao@oralcare.com', '$2y$12$bxXbzdNkfDrq7zbNBI3RMe5DTJ0ZEEIpJ13Fg9.Zo0Mu7ZMmpgY3.', TRUE);

INSERT INTO especialidade (id_especialidade, nome, descricao) VALUES
  (1, 'Clínica Geral', 'Atendimento odontológico geral'),
  (2, 'Ortodontia', 'Correção de má oclusão e alinhamento dentário'),
  (3, 'Endodontia', 'Tratamento de canal radicular'),
  (4, 'Implantodontia', 'Implantes dentários'),
  (5, 'Periodontia', 'Tratamento de gengivas e estruturas de suporte'),
  (6, 'Odontopediatria', 'Atendimento infantil'),
  (7, 'Cirurgia Bucomaxilofacial', 'Procedimentos cirúrgicos odontológicos'),
  (8, 'Estética Dental', 'Clareamento e estética do sorriso');

INSERT INTO dentista (id_dentista, id_usuario, nome, cpf, cro, telefone, ativo) VALUES
  (1, 2, 'Dr. Paulo Henrique', '11122233344', 'CRO-RO 12345', '(69) 99711-0011', TRUE),
  (2, 3, 'Dra. Beatriz Alves', '22233344455', 'CRO-RO 23456', '(69) 99822-3344', TRUE);

INSERT INTO dentista_especialidade (id_especialidade, id_dentista) VALUES
  (1, 1), (5, 1), (2, 2), (8, 2);

INSERT INTO tipo_procedimento (id_tipo_procedimento, id_especialidade, nome, duracao_minutos) VALUES
  (1, 1, 'Consulta de Avaliação', 30),
  (2, 1, 'Restauração (Resina)', 60),
  (3, 1, 'Extração Simples', 45),
  (4, 2, 'Instalação de Aparelho', 120),
  (5, 2, 'Manutenção de Aparelho', 30),
  (6, 3, 'Tratamento de Canal (1 canal)', 90),
  (7, 4, 'Instalação de Implante', 120),
  (8, 5, 'Raspagem e Alisamento Radicular', 60),
  (9, 8, 'Clareamento a Laser', 90),
  (10, 8, 'Clareamento Caseiro (kit)', 30);

INSERT INTO endereco (id_endereco, bairro, numero, logradouro, cidade, estado, cep) VALUES
  (1, 'Centro', '45', 'Rua das Palmeiras', 'Ji-Paraná', 'RO', '76900000'),
  (2, 'Urupá', '200', 'Av. Marechal Rondon', 'Ji-Paraná', 'RO', '76900110');

INSERT INTO paciente (id_paciente, id_endereco, nome, cpf, data_nascimento, sexo, telefone, email, observacoes, ativo) VALUES
  (1, 1, 'Maria Silva', '12345678900', '1991-03-14', 'F', '(69) 99841-2233', 'maria@email.com', '', TRUE),
  (2, 2, 'João Santos', '98765432100', '1997-07-22', 'M', '(69) 99712-5544', 'joao@email.com', '', TRUE);

INSERT INTO prontuario (id_prontuario, id_paciente, criado_em) VALUES
  (1, 1, '2024-10-01 08:00:00'),
  (2, 2, '2024-12-15 08:00:00');

INSERT INTO agendamento (id_agendamento, id_dentista, id_usuario, id_tipo_procedimento, id_paciente, data_hora_inicio, data_hora_fim, status, observacoes) VALUES
  (1, 1, 4, 1, 1, '2025-06-17 08:00:00', '2025-06-17 08:30:00', 'CONFIRMADO', ''),
  (2, 2, 4, 4, 2, '2025-06-17 09:00:00', '2025-06-17 11:00:00', 'AGENDADO', '');

INSERT INTO evolucao (id_evolucao, id_prontuario, id_dentista, id_agendamento, queixa_principal, data_atendimento, diagnostico, prescricao, procedimento_realizado) VALUES
  (1, 1, 1, 1, 'Limpeza de rotina', '2025-06-12 08:00:00', 'Boa saúde bucal. Observar sensibilidade no dente 16.', '', 'Profilaxia e aplicação de flúor');

INSERT INTO odontograma (id_evolucao, condicao, face, numero_dente, observacao) VALUES
  (1, 'Sensível', 'O', 16, 'Sensibilidade relatada no atendimento');

-- Ajusta o auto incremento depois dos dados iniciais.
ALTER TABLE usuario AUTO_INCREMENT = 5;
ALTER TABLE especialidade AUTO_INCREMENT = 9;
ALTER TABLE dentista AUTO_INCREMENT = 3;
ALTER TABLE tipo_procedimento AUTO_INCREMENT = 11;
ALTER TABLE endereco AUTO_INCREMENT = 3;
ALTER TABLE paciente AUTO_INCREMENT = 3;
ALTER TABLE prontuario AUTO_INCREMENT = 3;
ALTER TABLE agendamento AUTO_INCREMENT = 3;
ALTER TABLE evolucao AUTO_INCREMENT = 2;
