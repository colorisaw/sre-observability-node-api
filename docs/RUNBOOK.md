# Runbook Operacional SRE - `sre-observability-api`

## 1. Topologia e Portas

| Componente | Função | Porta Interna | Porta Padrão Exposta (Local) |

| :--- | :--- | :--- | :--- |

| `api` `sre-observability-api`) | API REST Node.js / Express | `3000` | `3000` |

| `db` `sre-observability-db`) | Banco relacional PostgreSQL 16 | `5432` | `5432` |

* **Liveness `GET /health`):** Verifica se o processo HTTP está responsivo `200 UP`). Não consulta o banco para evitar reinícios em cascata por indisponibilidade transitória do PostgreSQL.

* **Readiness `GET /ready`):** Executa `SELECT 1` via pool do PostgreSQL e mede `latency_ms`. Retorna `200 READY` ou `503 NOT_READY` quando o banco está indisponível.

---

## 2. Triagem e Mitigação de Incidentes

### Sintoma A: `GET /ready` retornando `503 NOT_READY`

1. **Confirmar isolamento de tráfego e estado dos serviços:**

   ```bash

   docker compose ps

   curl -i [http://localhost:3000/health](http://localhost:3000/health)

   curl -i [http://localhost:3000/ready](http://localhost:3000/ready)