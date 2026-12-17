export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      agente_financeiro_envios: {
        Row: {
          enviado_em: string
          id: string
          lembretes: number
          novidades: number
          resumo: boolean
        }
        Insert: {
          enviado_em?: string
          id?: string
          lembretes?: number
          novidades?: number
          resumo?: boolean
        }
        Update: {
          enviado_em?: string
          id?: string
          lembretes?: number
          novidades?: number
          resumo?: boolean
        }
        Relationships: []
      }
      agente_financeiro_itens: {
        Row: {
          avisado_em: string | null
          chave: string
          lembrado_para: string | null
          visto_desde: string
        }
        Insert: {
          avisado_em?: string | null
          chave: string
          lembrado_para?: string | null
          visto_desde?: string
        }
        Update: {
          avisado_em?: string | null
          chave?: string
          lembrado_para?: string | null
          visto_desde?: string
        }
        Relationships: []
      }
      academia_evasao_anterior: {
        Row: {
          alunos_inicio: number
          informado_em: string
          informado_por: string | null
          mes: string
          organization_id: string
          saidas: number
        }
        ComputedFields: never
        Insert: {
          alunos_inicio: number
          informado_em?: string
          informado_por?: string | null
          mes: string
          organization_id: string
          saidas: number
        }
        Update: {
          alunos_inicio?: number
          informado_em?: string
          informado_por?: string | null
          mes?: string
          organization_id?: string
          saidas?: number
        }
        Relationships: [
          {
            foreignKeyName: "academia_evasao_anterior_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "academia_evasao_anterior_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aceites_documentos: {
        Row: {
          aceito_em: string
          documento_id: string
          id: string
          organization_id: string | null
          texto_sha256: string | null
          user_agent: string | null
          user_id: string
          versao: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          documento_id: string
          id?: string
          organization_id?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          user_id: string
          versao?: string | null
        }
        Update: {
          aceito_em?: string
          documento_id?: string
          id?: string
          organization_id?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          user_id?: string
          versao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aceites_documentos_documento_id_fkey"
            columns: ["documento_id"]
            isOneToOne: false
            referencedRelation: "documentos_legais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aceites_documentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aceites_documentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aceites_termos_asaas: {
        Row: {
          aceito_em: string
          aceito_por: string
          id: string
          organization_id: string
          termos_url: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          aceito_por: string
          id?: string
          organization_id: string
          termos_url: string
        }
        Update: {
          aceito_em?: string
          aceito_por?: string
          id?: string
          organization_id?: string
          termos_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "aceites_termos_asaas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aceites_termos_asaas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      acessos_catraca_logs: {
        Row: {
          aluno_id: string | null
          catraca_id: string
          confirmado_por: string | null
          cpf_consultado: string | null
          created_at: string
          giro: string | null
          id: string
          nome_visitante_externo: string | null
          organization_id: string
          parceiro_externo: string | null
          resultado: string
          validado_offline: boolean
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          catraca_id: string
          confirmado_por?: string | null
          cpf_consultado?: string | null
          created_at?: string
          giro?: string | null
          id?: string
          nome_visitante_externo?: string | null
          organization_id: string
          parceiro_externo?: string | null
          resultado: string
          validado_offline?: boolean
        }
        Update: {
          aluno_id?: string | null
          catraca_id?: string
          confirmado_por?: string | null
          cpf_consultado?: string | null
          created_at?: string
          giro?: string | null
          id?: string
          nome_visitante_externo?: string | null
          organization_id?: string
          parceiro_externo?: string | null
          resultado?: string
          validado_offline?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "acessos_catraca_logs_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acessos_catraca_logs_catraca_id_fkey"
            columns: ["catraca_id"]
            isOneToOne: false
            referencedRelation: "organizacao_catracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acessos_catraca_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "acessos_catraca_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      agendamentos: {
        Row: {
          aluno_id: string
          created_at: string
          data: string
          id: string
          organization_id: string
          status: Database["public"]["Enums"]["agendamento_status"]
          turma_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          data: string
          id?: string
          organization_id: string
          status?: Database["public"]["Enums"]["agendamento_status"]
          turma_id: string
          updated_at?: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data?: string
          id?: string
          organization_id?: string
          status?: Database["public"]["Enums"]["agendamento_status"]
          turma_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "agendamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agendamentos_turma_id_fkey"
            columns: ["turma_id"]
            isOneToOne: false
            referencedRelation: "turmas"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas_catracas: {
        Row: {
          avisado_em: string
          catraca_id: string
          destinatario: string
          organization_id: string
          situacao: string
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string
          catraca_id: string
          destinatario?: string
          organization_id: string
          situacao: string
        }
        Update: {
          avisado_em?: string
          catraca_id?: string
          destinatario?: string
          organization_id?: string
          situacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_catracas_catraca_id_fkey"
            columns: ["catraca_id"]
            isOneToOne: false
            referencedRelation: "organizacao_catracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_catracas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "alertas_catracas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas_rotinas: {
        Row: {
          avisado_em: string
          nome: string
          situacao: string
        }
        ComputedFields: never
        Insert: {
          avisado_em?: string
          nome: string
          situacao: string
        }
        Update: {
          avisado_em?: string
          nome?: string
          situacao?: string
        }
        Relationships: []
      }
      alimentos_biblioteca: {
        Row: {
          calorias_kcal: number
          carboidratos_g: number
          categoria: string | null
          created_at: string
          gorduras_g: number
          id: string
          nome: string
          porcao_g: number
          proteinas_g: number
        }
        ComputedFields: never
        Insert: {
          calorias_kcal: number
          carboidratos_g?: number
          categoria?: string | null
          created_at?: string
          gorduras_g?: number
          id?: string
          nome: string
          porcao_g?: number
          proteinas_g?: number
        }
        Update: {
          calorias_kcal?: number
          carboidratos_g?: number
          categoria?: string | null
          created_at?: string
          gorduras_g?: number
          id?: string
          nome?: string
          porcao_g?: number
          proteinas_g?: number
        }
        Relationships: []
      }
      aluno_assinaturas: {
        Row: {
          aluno_id: string
          asaas_subscription_id: string | null
          cancelada_em: string | null
          cancelada_por: string | null
          cancelamento_motivo: string | null
          cartao_atualizado_em: string | null
          cartao_atualizado_por: string | null
          cartao_bandeira: string | null
          cartao_final: string | null
          cartao_recusado_em: string | null
          comissao_parceira_percentual: number | null
          created_at: string
          fatura_pendente_url: string | null
          forma_pagamento: string
          forma_recebimento_parceira: string | null
          id: string
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          organization_id: string
          parceira_id: string | null
          pausada_em: string | null
          pausada_por: string | null
          proxima_cobranca: string | null
          reconciliada_em: string | null
          status: Database["public"]["Enums"]["assinatura_status"]
          trial_fim: string | null
          updated_at: string
          valor_cobrado: number
          valor_repasse_arke: number | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          asaas_subscription_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          cancelamento_motivo?: string | null
          cartao_atualizado_em?: string | null
          cartao_atualizado_por?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          cartao_recusado_em?: string | null
          comissao_parceira_percentual?: number | null
          created_at?: string
          fatura_pendente_url?: string | null
          forma_pagamento?: string
          forma_recebimento_parceira?: string | null
          id?: string
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          organization_id: string
          parceira_id?: string | null
          pausada_em?: string | null
          pausada_por?: string | null
          proxima_cobranca?: string | null
          reconciliada_em?: string | null
          status?: Database["public"]["Enums"]["assinatura_status"]
          trial_fim?: string | null
          updated_at?: string
          valor_cobrado: number
          valor_repasse_arke?: number | null
        }
        Update: {
          aluno_id?: string
          asaas_subscription_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          cancelamento_motivo?: string | null
          cartao_atualizado_em?: string | null
          cartao_atualizado_por?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          cartao_recusado_em?: string | null
          comissao_parceira_percentual?: number | null
          created_at?: string
          fatura_pendente_url?: string | null
          forma_pagamento?: string
          forma_recebimento_parceira?: string | null
          id?: string
          nivel_atacado?: Database["public"]["Enums"]["nivel_atacado"]
          organization_id?: string
          parceira_id?: string | null
          pausada_em?: string | null
          pausada_por?: string | null
          proxima_cobranca?: string | null
          reconciliada_em?: string | null
          status?: Database["public"]["Enums"]["assinatura_status"]
          trial_fim?: string | null
          updated_at?: string
          valor_cobrado?: number
          valor_repasse_arke?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "aluno_assinaturas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: true
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_assinaturas_contrato: {
        Row: {
          aluno_id: string
          assinado_em: string
          contrato_id: string
          id: string
          nome_digitado: string
          organization_id: string
          sha256: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          assinado_em?: string
          contrato_id: string
          id?: string
          nome_digitado: string
          organization_id: string
          sha256: string
          user_agent?: string | null
        }
        Update: {
          aluno_id?: string
          assinado_em?: string
          contrato_id?: string
          id?: string
          nome_digitado?: string
          organization_id?: string
          sha256?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aluno_assinaturas_contrato_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_contrato_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos_matricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_contrato_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_assinaturas_contrato_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_consentimento_biometrico: {
        Row: {
          aceito_em: string
          aluno_id: string
          created_at: string
          excluido_do_equipamento_em: string | null
          finalidade: string
          id: string
          organization_id: string
          origem: string
          registrado_por: string | null
          retencao_descricao: string
          revogado_em: string | null
          revogado_por: string | null
          template_no_servidor: boolean
          termo_arquivo: string | null
          texto_sha256: string | null
          user_agent: string | null
          versao_texto: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          aluno_id: string
          created_at?: string
          excluido_do_equipamento_em?: string | null
          finalidade?: string
          id?: string
          organization_id: string
          origem?: string
          registrado_por?: string | null
          retencao_descricao?: string
          revogado_em?: string | null
          revogado_por?: string | null
          template_no_servidor?: boolean
          termo_arquivo?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto?: string | null
        }
        Update: {
          aceito_em?: string
          aluno_id?: string
          created_at?: string
          excluido_do_equipamento_em?: string | null
          finalidade?: string
          id?: string
          organization_id?: string
          origem?: string
          registrado_por?: string | null
          retencao_descricao?: string
          revogado_em?: string | null
          revogado_por?: string | null
          template_no_servidor?: boolean
          termo_arquivo?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aluno_consentimento_biometrico_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_consentimento_biometrico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_consentimento_biometrico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_consentimento_fotos_postural: {
        Row: {
          aceito_em: string
          aluno_id: string
          created_at: string
          id: string
          organization_id: string
          revogado_em: string | null
          revogado_por: string | null
          texto_sha256: string | null
          user_agent: string | null
          versao_texto: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          aluno_id: string
          created_at?: string
          id?: string
          organization_id: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto: string
        }
        Update: {
          aceito_em?: string
          aluno_id?: string
          created_at?: string
          id?: string
          organization_id?: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_consentimento_fotos_postural_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_consentimento_fotos_postural_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_consentimento_fotos_postural_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_consentimento_ia: {
        Row: {
          aceito_em: string
          aluno_id: string
          created_at: string
          finalidade: string
          id: string
          organization_id: string
          proposito: string
          provedor: string | null
          retencao_descricao: string
          revogado_em: string | null
          revogado_por: string | null
          texto_sha256: string | null
          user_agent: string | null
          versao_texto: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          aluno_id: string
          created_at?: string
          finalidade?: string
          id?: string
          organization_id: string
          proposito?: string
          provedor?: string | null
          retencao_descricao?: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto?: string
        }
        Update: {
          aceito_em?: string
          aluno_id?: string
          created_at?: string
          finalidade?: string
          id?: string
          organization_id?: string
          proposito?: string
          provedor?: string | null
          retencao_descricao?: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256?: string | null
          user_agent?: string | null
          versao_texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_consentimento_ia_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_consentimento_ia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_consentimento_ia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_fase_historico: {
        Row: {
          aluno_id: string
          created_at: string
          fase_anterior: Database["public"]["Enums"]["fase_jornada"] | null
          fase_nova: Database["public"]["Enums"]["fase_jornada"]
          id: string
          movido_por: string | null
          movido_por_nome: string | null
          observacao: string | null
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          fase_anterior?: Database["public"]["Enums"]["fase_jornada"] | null
          fase_nova: Database["public"]["Enums"]["fase_jornada"]
          id?: string
          movido_por?: string | null
          movido_por_nome?: string | null
          observacao?: string | null
          organization_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          fase_anterior?: Database["public"]["Enums"]["fase_jornada"] | null
          fase_nova?: Database["public"]["Enums"]["fase_jornada"]
          id?: string
          movido_por?: string | null
          movido_por_nome?: string | null
          observacao?: string | null
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_fase_historico_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_fase_historico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_fase_historico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_habitos: {
        Row: {
          aluno_id: string
          criado_em: string
          dias: string[]
          habito: number
          id: string
          organization_id: string
          pilar: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          criado_em?: string
          dias?: string[]
          habito: number
          id?: string
          organization_id: string
          pilar: string
        }
        Update: {
          aluno_id?: string
          criado_em?: string
          dias?: string[]
          habito?: number
          id?: string
          organization_id?: string
          pilar?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_habitos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_habitos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_habitos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_matriculas_academia: {
        Row: {
          aluno_id: string
          asaas_customer_id: string | null
          asaas_subscription_id: string | null
          cancelada_em: string | null
          cancelada_por: string | null
          cancelamento_motivo: string | null
          cartao_atualizado_em: string | null
          cartao_atualizado_por: string | null
          cartao_bandeira: string | null
          cartao_final: string | null
          cartao_recusado_em: string | null
          conta_asaas: string
          created_at: string
          data_inicio: string
          dia_vencimento: number
          forma_pagamento: string
          id: string
          organization_id: string
          pausada_em: string | null
          pausada_por: string | null
          plano_id: string
          registrado_por: string | null
          status: Database["public"]["Enums"]["status_matricula_academia"]
          updated_at: string
          valor_cobrado: number
          valor_liquido_academia: number
          valor_repasse_arke: number
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          cancelamento_motivo?: string | null
          cartao_atualizado_em?: string | null
          cartao_atualizado_por?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          cartao_recusado_em?: string | null
          conta_asaas?: string
          created_at?: string
          data_inicio?: string
          dia_vencimento: number
          forma_pagamento?: string
          id?: string
          organization_id: string
          pausada_em?: string | null
          pausada_por?: string | null
          plano_id: string
          registrado_por?: string | null
          status?: Database["public"]["Enums"]["status_matricula_academia"]
          updated_at?: string
          valor_cobrado: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
        }
        Update: {
          aluno_id?: string
          asaas_customer_id?: string | null
          asaas_subscription_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          cancelamento_motivo?: string | null
          cartao_atualizado_em?: string | null
          cartao_atualizado_por?: string | null
          cartao_bandeira?: string | null
          cartao_final?: string | null
          cartao_recusado_em?: string | null
          conta_asaas?: string
          created_at?: string
          data_inicio?: string
          dia_vencimento?: number
          forma_pagamento?: string
          id?: string
          organization_id?: string
          pausada_em?: string | null
          pausada_por?: string | null
          plano_id?: string
          registrado_por?: string | null
          status?: Database["public"]["Enums"]["status_matricula_academia"]
          updated_at?: string
          valor_cobrado?: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
        }
        Relationships: [
          {
            foreignKeyName: "aluno_matriculas_academia_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_matriculas_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_matriculas_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_matriculas_academia_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos_academia"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_objetivos: {
        Row: {
          aluno_id: string
          conquistas: string | null
          created_at: string
          dificuldades: string | null
          id: string
          objetivos: string[]
          organization_id: string
          proxima_revisao: string | null
          visao_3_anos: string | null
          visao_3_meses: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          conquistas?: string | null
          created_at?: string
          dificuldades?: string | null
          id?: string
          objetivos?: string[]
          organization_id: string
          proxima_revisao?: string | null
          visao_3_anos?: string | null
          visao_3_meses?: string | null
        }
        Update: {
          aluno_id?: string
          conquistas?: string | null
          created_at?: string
          dificuldades?: string | null
          id?: string
          objetivos?: string[]
          organization_id?: string
          proxima_revisao?: string | null
          visao_3_anos?: string | null
          visao_3_meses?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aluno_objetivos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_objetivos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_objetivos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_observacoes: {
        Row: {
          aluno_id: string
          autor_id: string | null
          created_at: string
          id: string
          organization_id: string
          texto: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          autor_id?: string | null
          created_at?: string
          id?: string
          organization_id: string
          texto: string
        }
        Update: {
          aluno_id?: string
          autor_id?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_observacoes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_observacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_observacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_parq: {
        Row: {
          algum_sim: boolean | null
          aluno_id: string
          atestado_caminho: string | null
          atestado_registrado_em: string | null
          atestado_registrado_por: string | null
          atestado_validade: string | null
          id: string
          organization_id: string
          respondido_em: string
          respostas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          algum_sim?: never
          aluno_id: string
          atestado_caminho?: string | null
          atestado_registrado_em?: string | null
          atestado_registrado_por?: string | null
          atestado_validade?: string | null
          id?: string
          organization_id: string
          respondido_em?: string
          respostas: NonNullable<Json>
        }
        Update: {
          algum_sim?: never
          aluno_id?: string
          atestado_caminho?: string | null
          atestado_registrado_em?: string | null
          atestado_registrado_por?: string | null
          atestado_validade?: string | null
          id?: string
          organization_id?: string
          respondido_em?: string
          respostas?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "aluno_parq_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: true
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_parq_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_parq_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_progressao_bloqueada: {
        Row: {
          aluno_id: string
          bloqueada_em: string
          motivo: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          bloqueada_em?: string
          motivo: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          bloqueada_em?: string
          motivo?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_progressao_bloqueada_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: true
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_progressao_bloqueada_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_progressao_bloqueada_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_rotina_semanal: {
        Row: {
          aluno_id: string
          dia_semana: number
          id: string
          modalidade: string | null
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          dia_semana: number
          id?: string
          modalidade?: string | null
          organization_id: string
          updated_at?: string
        }
        Update: {
          aluno_id?: string
          dia_semana?: number
          id?: string
          modalidade?: string | null
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aluno_rotina_semanal_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_rotina_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_rotina_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      aluno_valores: {
        Row: {
          aluno_id: string
          created_at: string
          id: string
          organization_id: string
          validade: string | null
          valores: string[]
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          id?: string
          organization_id: string
          validade?: string | null
          valores?: string[]
        }
        Update: {
          aluno_id?: string
          created_at?: string
          id?: string
          organization_id?: string
          validade?: string | null
          valores?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "aluno_valores_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aluno_valores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "aluno_valores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      alunos: {
        Row: {
          altura_cm: number | null
          anonimizado_em: string | null
          created_at: string
          data_inicio: string | null
          data_nascimento: string | null
          dia_checkin_semanal: number
          dias_descanso: number[]
          fase_jornada: Database["public"]["Enums"]["fase_jornada"]
          id: string
          identificador_catraca: string | null
          mentor_desde: string | null
          mentor_id: string | null
          meta_agua_ml: number
          meta_semanal_dias: number
          metodo_arke_ativado_em: string | null
          metodo_arke_ativado_por: string | null
          metodo_arke_status: Database["public"]["Enums"]["metodo_arke_status"]
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"] | null
          objetivo: string | null
          observacoes: string | null
          organization_id: string
          parceira_id: string | null
          peso_kg: number | null
          primeiro_acesso_em: string | null
          professor_referencia_id: string | null
          provedor_nutricao: Database["public"]["Enums"]["provedor_nutricao"]
          provedor_treino: Database["public"]["Enums"]["provedor_treino"]
          situacao_academia: Database["public"]["Enums"]["situacao_aluno_academia"]
          situacao_academia_em: string | null
          situacao_academia_motivo: string | null
          situacao_academia_por: string | null
          situacao_academia_retorno: string | null
          ultima_atividade_em: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          altura_cm?: number | null
          anonimizado_em?: string | null
          created_at?: string
          data_inicio?: string | null
          data_nascimento?: string | null
          dia_checkin_semanal?: number
          dias_descanso?: number[]
          fase_jornada?: Database["public"]["Enums"]["fase_jornada"]
          id?: string
          identificador_catraca?: string | null
          mentor_desde?: string | null
          mentor_id?: string | null
          meta_agua_ml?: number
          meta_semanal_dias?: number
          metodo_arke_ativado_em?: string | null
          metodo_arke_ativado_por?: string | null
          metodo_arke_status?: Database["public"]["Enums"]["metodo_arke_status"]
          nivel_atacado?: Database["public"]["Enums"]["nivel_atacado"] | null
          objetivo?: string | null
          observacoes?: string | null
          organization_id: string
          parceira_id?: string | null
          peso_kg?: number | null
          primeiro_acesso_em?: string | null
          professor_referencia_id?: string | null
          provedor_nutricao?: Database["public"]["Enums"]["provedor_nutricao"]
          provedor_treino?: Database["public"]["Enums"]["provedor_treino"]
          situacao_academia?: Database["public"]["Enums"]["situacao_aluno_academia"]
          situacao_academia_em?: string | null
          situacao_academia_motivo?: string | null
          situacao_academia_por?: string | null
          situacao_academia_retorno?: string | null
          ultima_atividade_em?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          altura_cm?: number | null
          anonimizado_em?: string | null
          created_at?: string
          data_inicio?: string | null
          data_nascimento?: string | null
          dia_checkin_semanal?: number
          dias_descanso?: number[]
          fase_jornada?: Database["public"]["Enums"]["fase_jornada"]
          id?: string
          identificador_catraca?: string | null
          mentor_desde?: string | null
          mentor_id?: string | null
          meta_agua_ml?: number
          meta_semanal_dias?: number
          metodo_arke_ativado_em?: string | null
          metodo_arke_ativado_por?: string | null
          metodo_arke_status?: Database["public"]["Enums"]["metodo_arke_status"]
          nivel_atacado?: Database["public"]["Enums"]["nivel_atacado"] | null
          objetivo?: string | null
          observacoes?: string | null
          organization_id?: string
          parceira_id?: string | null
          peso_kg?: number | null
          primeiro_acesso_em?: string | null
          professor_referencia_id?: string | null
          provedor_nutricao?: Database["public"]["Enums"]["provedor_nutricao"]
          provedor_treino?: Database["public"]["Enums"]["provedor_treino"]
          situacao_academia?: Database["public"]["Enums"]["situacao_aluno_academia"]
          situacao_academia_em?: string | null
          situacao_academia_motivo?: string | null
          situacao_academia_por?: string | null
          situacao_academia_retorno?: string | null
          ultima_atividade_em?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alunos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "alunos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alunos_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "alunos_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      anamnese_acolhimento: {
        Row: {
          alimentacao_rotina: string | null
          alimentos_gosta: string | null
          alimentos_nao_gosta: string | null
          aluno_id: string
          concluida_em: string | null
          consentimento_lgpd_aceito_em: string | null
          consentimento_lgpd_revogado_em: string | null
          consentimento_lgpd_sha256: string | null
          consentimento_lgpd_user_agent: string | null
          consentimento_lgpd_versao: string | null
          created_at: string
          dores_lesoes: string | null
          estilo_treino: string | null
          expectativas: string | null
          experiencias_exercicio: string | null
          frequencia_semanal_desejada: number | null
          id: string
          medicamentos: string | null
          nivel_estresse: string | null
          objetivo_principal: string | null
          organization_id: string
          qualidade_sono: string | null
          rotina_diaria: string | null
          tempo_disponivel: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alimentacao_rotina?: string | null
          alimentos_gosta?: string | null
          alimentos_nao_gosta?: string | null
          aluno_id: string
          concluida_em?: string | null
          consentimento_lgpd_aceito_em?: string | null
          consentimento_lgpd_revogado_em?: string | null
          consentimento_lgpd_sha256?: string | null
          consentimento_lgpd_user_agent?: string | null
          consentimento_lgpd_versao?: string | null
          created_at?: string
          dores_lesoes?: string | null
          estilo_treino?: string | null
          expectativas?: string | null
          experiencias_exercicio?: string | null
          frequencia_semanal_desejada?: number | null
          id?: string
          medicamentos?: string | null
          nivel_estresse?: string | null
          objetivo_principal?: string | null
          organization_id: string
          qualidade_sono?: string | null
          rotina_diaria?: string | null
          tempo_disponivel?: string | null
          updated_at?: string
        }
        Update: {
          alimentacao_rotina?: string | null
          alimentos_gosta?: string | null
          alimentos_nao_gosta?: string | null
          aluno_id?: string
          concluida_em?: string | null
          consentimento_lgpd_aceito_em?: string | null
          consentimento_lgpd_revogado_em?: string | null
          consentimento_lgpd_sha256?: string | null
          consentimento_lgpd_user_agent?: string | null
          consentimento_lgpd_versao?: string | null
          created_at?: string
          dores_lesoes?: string | null
          estilo_treino?: string | null
          expectativas?: string | null
          experiencias_exercicio?: string | null
          frequencia_semanal_desejada?: number | null
          id?: string
          medicamentos?: string | null
          nivel_estresse?: string | null
          objetivo_principal?: string | null
          organization_id?: string
          qualidade_sono?: string | null
          rotina_diaria?: string | null
          tempo_disponivel?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "anamnese_acolhimento_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: true
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anamnese_acolhimento_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "anamnese_acolhimento_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      arquivo_fiscal_arkefit: {
        Row: {
          arquivado_em: string
          asaas_payment_id: string | null
          data_pagamento: string | null
          id: string
          organizacao_documento: string | null
          organizacao_nome: string
          organization_id: string
          origem: string
          taxa_gateway: number | null
          valor_arkefit: number
          valor_cobrado: number
        }
        ComputedFields: never
        Insert: {
          arquivado_em?: string
          asaas_payment_id?: string | null
          data_pagamento?: string | null
          id?: string
          organizacao_documento?: string | null
          organizacao_nome: string
          organization_id: string
          origem: string
          taxa_gateway?: number | null
          valor_arkefit: number
          valor_cobrado: number
        }
        Update: {
          arquivado_em?: string
          asaas_payment_id?: string | null
          data_pagamento?: string | null
          id?: string
          organizacao_documento?: string | null
          organizacao_nome?: string
          organization_id?: string
          origem?: string
          taxa_gateway?: number | null
          valor_arkefit?: number
          valor_cobrado?: number
        }
        Relationships: []
      }
      asaas_clientes_academia: {
        Row: {
          aluno_id: string
          ambiente: string
          asaas_customer_id: string
          atualizado_em: string
          criado_em: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          ambiente: string
          asaas_customer_id: string
          atualizado_em?: string
          criado_em?: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          ambiente?: string
          asaas_customer_id?: string
          atualizado_em?: string
          criado_em?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "asaas_clientes_academia_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asaas_clientes_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "asaas_clientes_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_saida_pendente: {
        Row: {
          aluno_id: string
          ambiente: string | null
          atualizado_em: string
          conta_da_academia: boolean
          criado_em: string
          organization_id: string
          outras_matriculas: string[]
          outros_vinculos: boolean
          tentativas: number
          ultimo_erro: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          ambiente?: string | null
          atualizado_em?: string
          conta_da_academia?: boolean
          criado_em?: string
          organization_id: string
          outras_matriculas?: string[]
          outros_vinculos: boolean
          tentativas?: number
          ultimo_erro?: string | null
          user_id?: string | null
        }
        Update: {
          aluno_id?: string
          ambiente?: string | null
          atualizado_em?: string
          conta_da_academia?: boolean
          criado_em?: string
          organization_id?: string
          outras_matriculas?: string[]
          outros_vinculos?: boolean
          tentativas?: number
          ultimo_erro?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      asaas_webhook_academia: {
        Row: {
          ambiente: string
          asaas_webhook_id: string | null
          organization_id: string
          registrado_em: string
          registrado_por: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          ambiente: string
          asaas_webhook_id?: string | null
          organization_id: string
          registrado_em?: string
          registrado_por?: string | null
          token_hash: string
        }
        Update: {
          ambiente?: string
          asaas_webhook_id?: string | null
          organization_id?: string
          registrado_em?: string
          registrado_por?: string | null
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "asaas_webhook_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "asaas_webhook_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      asaas_webhook_events: {
        Row: {
          asaas_event_id: string | null
          asaas_payment_id: string | null
          created_at: string
          erro: string | null
          id: string
          payload: NonNullable<Json>
          processado: boolean
          processed_at: string | null
          resultado: string | null
          tipo_evento: string | null
        }
        ComputedFields: never
        Insert: {
          asaas_event_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          erro?: string | null
          id?: string
          payload: NonNullable<Json>
          processado?: boolean
          processed_at?: string | null
          resultado?: string | null
          tipo_evento?: string | null
        }
        Update: {
          asaas_event_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          erro?: string | null
          id?: string
          payload?: NonNullable<Json>
          processado?: boolean
          processed_at?: string | null
          resultado?: string | null
          tipo_evento?: string | null
        }
        Relationships: []
      }
      assistente_perguntas: {
        Row: {
          artigos: string[]
          created_at: string
          id: string
          intencoes: string[]
          organization_id: string
          resolveu: boolean | null
          user_id: string | null
          usou_ia: boolean
        }
        ComputedFields: never
        Insert: {
          artigos?: string[]
          created_at?: string
          id?: string
          intencoes?: string[]
          organization_id: string
          resolveu?: boolean | null
          user_id?: string | null
          usou_ia?: boolean
        }
        Update: {
          artigos?: string[]
          created_at?: string
          id?: string
          intencoes?: string[]
          organization_id?: string
          resolveu?: boolean | null
          user_id?: string | null
          usou_ia?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "assistente_perguntas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "assistente_perguntas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_acoes_sensiveis: {
        Row: {
          acao: string
          ator_email: string | null
          ator_user_id: string | null
          created_at: string
          detalhes: NonNullable<Json>
          entidade: string
          entidade_id: string | null
          id: string
          organizacao_nome: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          ator_email?: string | null
          ator_user_id?: string | null
          created_at?: string
          detalhes?: NonNullable<Json>
          entidade: string
          entidade_id?: string | null
          id?: string
          organizacao_nome?: string | null
        }
        Update: {
          acao?: string
          ator_email?: string | null
          ator_user_id?: string | null
          created_at?: string
          detalhes?: NonNullable<Json>
          entidade?: string
          entidade_id?: string | null
          id?: string
          organizacao_nome?: string | null
        }
        Relationships: []
      }
      avaliacoes_atendimento: {
        Row: {
          chamado_id: string
          comentario: string | null
          created_at: string
          id: string
          nota: number
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chamado_id: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota: number
          organization_id: string
          user_id: string
        }
        Update: {
          chamado_id?: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota?: number
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_atendimento_chamado_id_fkey"
            columns: ["chamado_id"]
            isOneToOne: true
            referencedRelation: "chamados_suporte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_atendimento_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "avaliacoes_atendimento_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      avaliacoes_fisicas: {
        Row: {
          altura_cm: number | null
          aluno_id: string
          avaliado_por: string | null
          created_at: string
          data_avaliacao: string
          data_proxima_avaliacao: string | null
          dc_abdominal: number | null
          dc_axilar_media: number | null
          dc_coxa: number | null
          dc_peitoral: number | null
          dc_subescapular: number | null
          dc_suprailiaca: number | null
          dc_triceps: number | null
          dores_relatadas: string | null
          historico_clinico: string | null
          id: string
          imc: number | null
          meta_gordura_direcao: string | null
          meta_gordura_valor: number | null
          meta_musculo_direcao: string | null
          meta_musculo_valor: number | null
          meta_peso_direcao: string | null
          meta_peso_kg: number | null
          musculo_percentual: number | null
          observacoes: string | null
          organization_id: string
          percentual_gordura: number | null
          perim_abdomen: number | null
          perim_antebraco: number | null
          perim_braco: number | null
          perim_cintura: number | null
          perim_coxa: number | null
          perim_panturrilha: number | null
          perim_quadril: number | null
          peso_kg: number | null
          pontos: number
        }
        ComputedFields: never
        Insert: {
          altura_cm?: number | null
          aluno_id: string
          avaliado_por?: string | null
          created_at?: string
          data_avaliacao?: string
          data_proxima_avaliacao?: string | null
          dc_abdominal?: number | null
          dc_axilar_media?: number | null
          dc_coxa?: number | null
          dc_peitoral?: number | null
          dc_subescapular?: number | null
          dc_suprailiaca?: number | null
          dc_triceps?: number | null
          dores_relatadas?: string | null
          historico_clinico?: string | null
          id?: string
          imc?: never
          meta_gordura_direcao?: string | null
          meta_gordura_valor?: number | null
          meta_musculo_direcao?: string | null
          meta_musculo_valor?: number | null
          meta_peso_direcao?: string | null
          meta_peso_kg?: number | null
          musculo_percentual?: number | null
          observacoes?: string | null
          organization_id: string
          percentual_gordura?: number | null
          perim_abdomen?: number | null
          perim_antebraco?: number | null
          perim_braco?: number | null
          perim_cintura?: number | null
          perim_coxa?: number | null
          perim_panturrilha?: number | null
          perim_quadril?: number | null
          peso_kg?: number | null
          pontos?: number
        }
        Update: {
          altura_cm?: number | null
          aluno_id?: string
          avaliado_por?: string | null
          created_at?: string
          data_avaliacao?: string
          data_proxima_avaliacao?: string | null
          dc_abdominal?: number | null
          dc_axilar_media?: number | null
          dc_coxa?: number | null
          dc_peitoral?: number | null
          dc_subescapular?: number | null
          dc_suprailiaca?: number | null
          dc_triceps?: number | null
          dores_relatadas?: string | null
          historico_clinico?: string | null
          id?: string
          imc?: never
          meta_gordura_direcao?: string | null
          meta_gordura_valor?: number | null
          meta_musculo_direcao?: string | null
          meta_musculo_valor?: number | null
          meta_peso_direcao?: string | null
          meta_peso_kg?: number | null
          musculo_percentual?: number | null
          observacoes?: string | null
          organization_id?: string
          percentual_gordura?: number | null
          perim_abdomen?: number | null
          perim_antebraco?: number | null
          perim_braco?: number | null
          perim_cintura?: number | null
          perim_coxa?: number | null
          perim_panturrilha?: number | null
          perim_quadril?: number | null
          peso_kg?: number | null
          pontos?: number
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_fisicas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_fisicas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "avaliacoes_fisicas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_ao_aluno: {
        Row: {
          aluno_id: string
          canais: string[]
          enviado_em: string
          id: string
          organization_id: string
          referencia: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          canais: string[]
          enviado_em?: string
          id?: string
          organization_id: string
          referencia: string
          tipo: string
        }
        Update: {
          aluno_id?: string
          canais?: string[]
          enviado_em?: string
          id?: string
          organization_id?: string
          referencia?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_ao_aluno_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_ao_aluno_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "avisos_ao_aluno_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      avisos_pendentes: {
        Row: {
          criado_em: string
          enviado_em: string | null
          id: string
          organization_id: string
          para_user_id: string
          ref_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          enviado_em?: string | null
          id?: string
          organization_id: string
          para_user_id: string
          ref_id: string
          tipo: string
        }
        Update: {
          criado_em?: string
          enviado_em?: string | null
          id?: string
          organization_id?: string
          para_user_id?: string
          ref_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_pendentes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "avisos_pendentes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      balanco_academia: {
        Row: {
          atualizado_em: string
          atualizado_por: string | null
          caixa_bancos: number
          contas_a_pagar: number
          contas_a_receber: number
          data_referencia: string
          emprestimos_curto: number
          emprestimos_longo: number
          equipamentos: number
          id: string
          organization_id: string
          outras_dividas: number
          outros_ativos: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          atualizado_por?: string | null
          caixa_bancos?: number
          contas_a_pagar?: number
          contas_a_receber?: number
          data_referencia?: string
          emprestimos_curto?: number
          emprestimos_longo?: number
          equipamentos?: number
          id?: string
          organization_id: string
          outras_dividas?: number
          outros_ativos?: number
        }
        Update: {
          atualizado_em?: string
          atualizado_por?: string | null
          caixa_bancos?: number
          contas_a_pagar?: number
          contas_a_receber?: number
          data_referencia?: string
          emprestimos_curto?: number
          emprestimos_longo?: number
          equipamentos?: number
          id?: string
          organization_id?: string
          outras_dividas?: number
          outros_ativos?: number
        }
        Relationships: [
          {
            foreignKeyName: "balanco_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "balanco_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      briefings_enviados: {
        Row: {
          canal: string
          created_at: string
          destino: string | null
          enviado_em: string | null
          erro: string | null
          id: string
          numeros: NonNullable<Json>
          organization_id: string
          semana: string
        }
        ComputedFields: never
        Insert: {
          canal?: string
          created_at?: string
          destino?: string | null
          enviado_em?: string | null
          erro?: string | null
          id?: string
          numeros?: NonNullable<Json>
          organization_id: string
          semana: string
        }
        Update: {
          canal?: string
          created_at?: string
          destino?: string | null
          enviado_em?: string | null
          erro?: string | null
          id?: string
          numeros?: NonNullable<Json>
          organization_id?: string
          semana?: string
        }
        Relationships: [
          {
            foreignKeyName: "briefings_enviados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "briefings_enviados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      chamados_suporte: {
        Row: {
          acao: string | null
          artigos: string[]
          concluido_em: string | null
          contexto: NonNullable<Json>
          created_at: string
          desfecho: string | null
          id: string
          organization_id: string
          papel: string | null
          pergunta: string
          prazo: string
          proxima_checagem: string | null
          responsavel_id: string | null
          resposta_assistente: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          artigos?: string[]
          concluido_em?: string | null
          contexto?: NonNullable<Json>
          created_at?: string
          desfecho?: string | null
          id?: string
          organization_id: string
          papel?: string | null
          pergunta: string
          prazo?: string
          proxima_checagem?: string | null
          responsavel_id?: string | null
          resposta_assistente?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          acao?: string | null
          artigos?: string[]
          concluido_em?: string | null
          contexto?: NonNullable<Json>
          created_at?: string
          desfecho?: string | null
          id?: string
          organization_id?: string
          papel?: string | null
          pergunta?: string
          prazo?: string
          proxima_checagem?: string | null
          responsavel_id?: string | null
          resposta_assistente?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chamados_suporte_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "chamados_suporte_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      checkins: {
        Row: {
          aluno_id: string
          comentario: string | null
          created_at: string
          data: string
          id: string
          motivo_dificuldade:
            | Database["public"]["Enums"]["motivo_dificuldade"]
            | null
          organization_id: string
          status: Database["public"]["Enums"]["checkin_status"]
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          comentario?: string | null
          created_at?: string
          data?: string
          id?: string
          motivo_dificuldade?:
            | Database["public"]["Enums"]["motivo_dificuldade"]
            | null
          organization_id: string
          status: Database["public"]["Enums"]["checkin_status"]
        }
        Update: {
          aluno_id?: string
          comentario?: string | null
          created_at?: string
          data?: string
          id?: string
          motivo_dificuldade?:
            | Database["public"]["Enums"]["motivo_dificuldade"]
            | null
          organization_id?: string
          status?: Database["public"]["Enums"]["checkin_status"]
        }
        Relationships: [
          {
            foreignKeyName: "checkins_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkins_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "checkins_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      checkins_semanais: {
        Row: {
          alerta: boolean
          alimentacao: number
          aluno_id: string
          comentario: string | null
          dor: boolean
          energia: number
          estresse: number
          falta_justificada: boolean
          hidratacao: number
          humor: number
          id: string
          meta_treinos: number
          organization_id: string
          precisa_ajuda: boolean
          respondido_em: string
          semana: string
          sono: number
          treinos_feitos: number
        }
        ComputedFields: never
        Insert: {
          alerta?: boolean
          alimentacao: number
          aluno_id: string
          comentario?: string | null
          dor?: boolean
          energia: number
          estresse: number
          falta_justificada?: boolean
          hidratacao: number
          humor: number
          id?: string
          meta_treinos: number
          organization_id: string
          precisa_ajuda?: boolean
          respondido_em?: string
          semana: string
          sono: number
          treinos_feitos: number
        }
        Update: {
          alerta?: boolean
          alimentacao?: number
          aluno_id?: string
          comentario?: string | null
          dor?: boolean
          energia?: number
          estresse?: number
          falta_justificada?: boolean
          hidratacao?: number
          humor?: number
          id?: string
          meta_treinos?: number
          organization_id?: string
          precisa_ajuda?: boolean
          respondido_em?: string
          semana?: string
          sono?: number
          treinos_feitos?: number
        }
        Relationships: [
          {
            foreignKeyName: "checkins_semanais_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "checkins_semanais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "checkins_semanais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cobrancas_avulsas: {
        Row: {
          aluno_id: string
          asaas_payment_id: string | null
          cancelada_em: string | null
          cancelada_por: string | null
          conta_asaas: string
          created_at: string
          criada_por: string | null
          data_pagamento: string | null
          descricao: string
          emitida_em: string | null
          id: string
          invoice_url: string | null
          organization_id: string
          status: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway: number | null
          tipo: Database["public"]["Enums"]["cobranca_avulsa_tipo"]
          updated_at: string
          valor: number
          valor_liquido_academia: number
          valor_repasse_arke: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          asaas_payment_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          conta_asaas?: string
          created_at?: string
          criada_por?: string | null
          data_pagamento?: string | null
          descricao: string
          emitida_em?: string | null
          id?: string
          invoice_url?: string | null
          organization_id: string
          status?: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway?: number | null
          tipo: Database["public"]["Enums"]["cobranca_avulsa_tipo"]
          updated_at?: string
          valor: number
          valor_liquido_academia: number
          valor_repasse_arke: number
          vencimento: string
        }
        Update: {
          aluno_id?: string
          asaas_payment_id?: string | null
          cancelada_em?: string | null
          cancelada_por?: string | null
          conta_asaas?: string
          created_at?: string
          criada_por?: string | null
          data_pagamento?: string | null
          descricao?: string
          emitida_em?: string | null
          id?: string
          invoice_url?: string | null
          organization_id?: string
          status?: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway?: number | null
          tipo?: Database["public"]["Enums"]["cobranca_avulsa_tipo"]
          updated_at?: string
          valor?: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_avulsas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cobrancas_avulsas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "cobrancas_avulsas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cobrancas_b2b: {
        Row: {
          asaas_customer_id: string | null
          asaas_payment_id: string | null
          created_at: string
          criado_por: string | null
          data_pagamento: string | null
          descricao: string
          erro_detalhe: string | null
          forma_pagamento: string
          id: string
          invoice_url: string | null
          organization_id: string
          pix_copia_cola: string | null
          pix_qr_code_base64: string | null
          status: string
          taxa_gateway: number | null
          updated_at: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          asaas_customer_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          criado_por?: string | null
          data_pagamento?: string | null
          descricao: string
          erro_detalhe?: string | null
          forma_pagamento: string
          id?: string
          invoice_url?: string | null
          organization_id: string
          pix_copia_cola?: string | null
          pix_qr_code_base64?: string | null
          status?: string
          taxa_gateway?: number | null
          updated_at?: string
          valor: number
          vencimento?: string
        }
        Update: {
          asaas_customer_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          criado_por?: string | null
          data_pagamento?: string | null
          descricao?: string
          erro_detalhe?: string | null
          forma_pagamento?: string
          id?: string
          invoice_url?: string | null
          organization_id?: string
          pix_copia_cola?: string | null
          pix_qr_code_base64?: string | null
          status?: string
          taxa_gateway?: number | null
          updated_at?: string
          valor?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "cobrancas_b2b_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "cobrancas_b2b_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes_parceira: {
        Row: {
          aluno_assinatura_id: string | null
          aluno_id: string | null
          asaas_payment_id: string | null
          created_at: string
          data_pagamento: string
          estornada_em: string | null
          estorno_repasse_id: string | null
          forma: string
          id: string
          organization_id: string
          pagamento_id: string | null
          percentual: number
          repasse_id: string | null
          status: string
          valor: number
          valor_mensalidade: number
        }
        ComputedFields: never
        Insert: {
          aluno_assinatura_id?: string | null
          aluno_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          data_pagamento: string
          estornada_em?: string | null
          estorno_repasse_id?: string | null
          forma: string
          id?: string
          organization_id: string
          pagamento_id?: string | null
          percentual: number
          repasse_id?: string | null
          status?: string
          valor: number
          valor_mensalidade: number
        }
        Update: {
          aluno_assinatura_id?: string | null
          aluno_id?: string | null
          asaas_payment_id?: string | null
          created_at?: string
          data_pagamento?: string
          estornada_em?: string | null
          estorno_repasse_id?: string | null
          forma?: string
          id?: string
          organization_id?: string
          pagamento_id?: string | null
          percentual?: number
          repasse_id?: string | null
          status?: string
          valor?: number
          valor_mensalidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_parceira_aluno_assinatura_id_fkey"
            columns: ["aluno_assinatura_id"]
            isOneToOne: false
            referencedRelation: "aluno_assinaturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceira_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceira_estorno_repasse_id_fkey"
            columns: ["estorno_repasse_id"]
            isOneToOne: false
            referencedRelation: "repasses_parceira"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceira_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "comissoes_parceira_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceira_pagamento_id_fkey"
            columns: ["pagamento_id"]
            isOneToOne: true
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceira_repasse_id_fkey"
            columns: ["repasse_id"]
            isOneToOne: false
            referencedRelation: "repasses_parceira"
            referencedColumns: ["id"]
          },
        ]
      }
      competicao_participantes: {
        Row: {
          aluno_id: string
          competicao_id: string
          created_at: string
          id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          competicao_id: string
          created_at?: string
          id?: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          competicao_id?: string
          created_at?: string
          id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "competicao_participantes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competicao_participantes_competicao_id_fkey"
            columns: ["competicao_id"]
            isOneToOne: false
            referencedRelation: "competicoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competicao_participantes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "competicao_participantes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      competicoes: {
        Row: {
          created_at: string
          criado_por: string | null
          data_fim: string
          data_inicio: string
          descricao: string | null
          id: string
          metrica: Database["public"]["Enums"]["competicao_metrica"]
          organization_id: string
          para_todos: boolean
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          data_fim: string
          data_inicio: string
          descricao?: string | null
          id?: string
          metrica?: Database["public"]["Enums"]["competicao_metrica"]
          organization_id: string
          para_todos?: boolean
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          id?: string
          metrica?: Database["public"]["Enums"]["competicao_metrica"]
          organization_id?: string
          para_todos?: boolean
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competicoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "competicoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      compromisso_metas: {
        Row: {
          compromisso_id: string
          concluida: boolean
          created_at: string
          id: string
          objetivo_vinculado: string | null
          organization_id: string
          texto: string
          valor_vinculado: string | null
        }
        ComputedFields: never
        Insert: {
          compromisso_id: string
          concluida?: boolean
          created_at?: string
          id?: string
          objetivo_vinculado?: string | null
          organization_id: string
          texto: string
          valor_vinculado?: string | null
        }
        Update: {
          compromisso_id?: string
          concluida?: boolean
          created_at?: string
          id?: string
          objetivo_vinculado?: string | null
          organization_id?: string
          texto?: string
          valor_vinculado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "compromisso_metas_compromisso_id_fkey"
            columns: ["compromisso_id"]
            isOneToOne: false
            referencedRelation: "compromisso_semanal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisso_metas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "compromisso_metas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      compromisso_semanal: {
        Row: {
          aluno_id: string
          created_at: string
          id: string
          organization_id: string
          semana: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          id?: string
          organization_id: string
          semana: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          id?: string
          organization_id?: string
          semana?: string
        }
        Relationships: [
          {
            foreignKeyName: "compromisso_semanal_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compromisso_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "compromisso_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicados: {
        Row: {
          criado_em: string
          criado_por: string | null
          expira_em: string | null
          id: string
          mensagem: string
          organization_id: string
          publico: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          expira_em?: string | null
          id?: string
          mensagem: string
          organization_id: string
          publico?: string
          titulo: string
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          expira_em?: string | null
          id?: string
          mensagem?: string
          organization_id?: string
          publico?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "comunicados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      comunicados_lidos: {
        Row: {
          comunicado_id: string
          lido_em: string
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comunicado_id: string
          lido_em?: string
          organization_id: string
          user_id: string
        }
        Update: {
          comunicado_id?: string
          lido_em?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comunicados_lidos_comunicado_id_fkey"
            columns: ["comunicado_id"]
            isOneToOne: false
            referencedRelation: "comunicados"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comunicados_lidos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "comunicados_lidos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencias_corporais: {
        Row: {
          cintura_cm: number | null
          conferido_por: string
          created_at: string
          estimada_cintura_cm: number | null
          estimada_gordura_pct: number | null
          estimada_pescoco_cm: number | null
          estimada_quadril_cm: number | null
          gordura_bio_pct: number | null
          id: string
          leitura_id: string
          organization_id: string
          pescoco_cm: number | null
          quadril_cm: number | null
          updated_at: string
          versao_regra: string
        }
        ComputedFields: never
        Insert: {
          cintura_cm?: number | null
          conferido_por?: string
          created_at?: string
          estimada_cintura_cm?: number | null
          estimada_gordura_pct?: number | null
          estimada_pescoco_cm?: number | null
          estimada_quadril_cm?: number | null
          gordura_bio_pct?: number | null
          id?: string
          leitura_id: string
          organization_id: string
          pescoco_cm?: number | null
          quadril_cm?: number | null
          updated_at?: string
          versao_regra: string
        }
        Update: {
          cintura_cm?: number | null
          conferido_por?: string
          created_at?: string
          estimada_cintura_cm?: number | null
          estimada_gordura_pct?: number | null
          estimada_pescoco_cm?: number | null
          estimada_quadril_cm?: number | null
          gordura_bio_pct?: number | null
          id?: string
          leitura_id?: string
          organization_id?: string
          pescoco_cm?: number | null
          quadril_cm?: number | null
          updated_at?: string
          versao_regra?: string
        }
        Relationships: [
          {
            foreignKeyName: "conferencias_corporais_leitura_id_fkey"
            columns: ["leitura_id"]
            isOneToOne: true
            referencedRelation: "leituras_posturais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencias_corporais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "conferencias_corporais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      conferencias_posturais: {
        Row: {
          chave: string
          comentario: string | null
          conferido_por: string
          created_at: string
          id: string
          leitura_id: string
          organization_id: string
          updated_at: string
          veredito: string
          versao_regra: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          comentario?: string | null
          conferido_por?: string
          created_at?: string
          id?: string
          leitura_id: string
          organization_id: string
          updated_at?: string
          veredito: string
          versao_regra: string
        }
        Update: {
          chave?: string
          comentario?: string | null
          conferido_por?: string
          created_at?: string
          id?: string
          leitura_id?: string
          organization_id?: string
          updated_at?: string
          veredito?: string
          versao_regra?: string
        }
        Relationships: [
          {
            foreignKeyName: "conferencias_posturais_leitura_id_fkey"
            columns: ["leitura_id"]
            isOneToOne: false
            referencedRelation: "leituras_posturais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conferencias_posturais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "conferencias_posturais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      consultas_metodo: {
        Row: {
          aluno_id: string
          aviso_d3_em: string | null
          created_at: string
          data_prevista: string
          id: string
          link_chamada: string | null
          marcada_para: string | null
          organization_id: string
          proximo_passo: string | null
          registrada_em: string | null
          registrada_por: string | null
          resumo: string | null
          status: string
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          aviso_d3_em?: string | null
          created_at?: string
          data_prevista: string
          id?: string
          link_chamada?: string | null
          marcada_para?: string | null
          organization_id: string
          proximo_passo?: string | null
          registrada_em?: string | null
          registrada_por?: string | null
          resumo?: string | null
          status?: string
          tipo: string
          updated_at?: string
        }
        Update: {
          aluno_id?: string
          aviso_d3_em?: string | null
          created_at?: string
          data_prevista?: string
          id?: string
          link_chamada?: string | null
          marcada_para?: string | null
          organization_id?: string
          proximo_passo?: string | null
          registrada_em?: string | null
          registrada_por?: string | null
          resumo?: string | null
          status?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultas_metodo_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultas_metodo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "consultas_metodo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contatos_comerciais: {
        Row: {
          agendado_para: string | null
          aluno_id: string | null
          apresentacao_em: string | null
          canal: string
          comentario: string
          created_at: string
          criado_por: string
          id: string
          item_id: string | null
          lead_id: string | null
          objecao: string | null
          organization_id: string | null
          resultado: string
        }
        ComputedFields: never
        Insert: {
          agendado_para?: string | null
          aluno_id?: string | null
          apresentacao_em?: string | null
          canal: string
          comentario: string
          created_at?: string
          criado_por: string
          id?: string
          item_id?: string | null
          lead_id?: string | null
          objecao?: string | null
          organization_id?: string | null
          resultado: string
        }
        Update: {
          agendado_para?: string | null
          aluno_id?: string | null
          apresentacao_em?: string | null
          canal?: string
          comentario?: string
          created_at?: string
          criado_por?: string
          id?: string
          item_id?: string | null
          lead_id?: string | null
          objecao?: string | null
          organization_id?: string | null
          resultado?: string
        }
        Relationships: [
          {
            foreignKeyName: "contatos_comerciais_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contatos_comerciais_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "ronda_arkefit_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contatos_comerciais_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads_comerciais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contatos_comerciais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "contatos_comerciais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos_matricula: {
        Row: {
          ativo: boolean
          conteudo: string
          criado_em: string
          criado_por: string | null
          id: string
          organization_id: string
          titulo: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          conteudo: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          organization_id: string
          titulo?: string
          versao: number
        }
        Update: {
          ativo?: boolean
          conteudo?: string
          criado_em?: string
          criado_por?: string | null
          id?: string
          organization_id?: string
          titulo?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_matricula_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "contratos_matricula_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_participantes: {
        Row: {
          aluno_id: string
          created_at: string
          desafio_id: string
          id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          desafio_id: string
          id?: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          desafio_id?: string
          id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_participantes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_participantes_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_participantes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "desafio_participantes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      desafio_progresso: {
        Row: {
          aluno_id: string
          concluido: boolean
          concluido_em: string | null
          concluido_por: string | null
          created_at: string
          desafio_id: string
          id: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          concluido?: boolean
          concluido_em?: string | null
          concluido_por?: string | null
          created_at?: string
          desafio_id: string
          id?: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          aluno_id?: string
          concluido?: boolean
          concluido_em?: string | null
          concluido_por?: string | null
          created_at?: string
          desafio_id?: string
          id?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafio_progresso_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_progresso_desafio_id_fkey"
            columns: ["desafio_id"]
            isOneToOne: false
            referencedRelation: "desafios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desafio_progresso_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "desafio_progresso_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      desafios: {
        Row: {
          created_at: string
          criado_por: string | null
          data_fim: string
          data_inicio: string
          descricao: string | null
          id: string
          meta_valor: number | null
          organization_id: string
          para_todos: boolean
          pontos: number
          tipo: Database["public"]["Enums"]["desafio_tipo"]
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          data_fim: string
          data_inicio: string
          descricao?: string | null
          id?: string
          meta_valor?: number | null
          organization_id: string
          para_todos?: boolean
          pontos?: number
          tipo?: Database["public"]["Enums"]["desafio_tipo"]
          titulo: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          id?: string
          meta_valor?: number | null
          organization_id?: string
          para_todos?: boolean
          pontos?: number
          tipo?: Database["public"]["Enums"]["desafio_tipo"]
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "desafios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "desafios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      dias_de_avaliacao: {
        Row: {
          codigo: string
          conduzido_por: string | null
          created_at: string
          criado_por: string | null
          data: string
          id: string
          local: string | null
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          codigo?: string
          conduzido_por?: string | null
          created_at?: string
          criado_por?: string | null
          data: string
          id?: string
          local?: string | null
          organization_id: string
        }
        Update: {
          codigo?: string
          conduzido_por?: string | null
          created_at?: string
          criado_por?: string | null
          data?: string
          id?: string
          local?: string | null
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dias_de_avaliacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "dias_de_avaliacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      dieta_adesao: {
        Row: {
          adesao_percentual: number
          agua_ml: number
          aluno_id: string
          consumiu_alcool: boolean
          consumiu_doce: boolean
          created_at: string
          data: string
          dieta_id: string
          fome_manha: boolean
          fome_noite: boolean
          fome_tarde: boolean
          id: string
          nivel_saciedade: string | null
          observacoes: string | null
          organization_id: string
          refeicoes_marcadas: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adesao_percentual?: number
          agua_ml?: number
          aluno_id: string
          consumiu_alcool?: boolean
          consumiu_doce?: boolean
          created_at?: string
          data: string
          dieta_id: string
          fome_manha?: boolean
          fome_noite?: boolean
          fome_tarde?: boolean
          id?: string
          nivel_saciedade?: string | null
          observacoes?: string | null
          organization_id: string
          refeicoes_marcadas?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          adesao_percentual?: number
          agua_ml?: number
          aluno_id?: string
          consumiu_alcool?: boolean
          consumiu_doce?: boolean
          created_at?: string
          data?: string
          dieta_id?: string
          fome_manha?: boolean
          fome_noite?: boolean
          fome_tarde?: boolean
          id?: string
          nivel_saciedade?: string | null
          observacoes?: string | null
          organization_id?: string
          refeicoes_marcadas?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dieta_adesao_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieta_adesao_dieta_id_fkey"
            columns: ["dieta_id"]
            isOneToOne: false
            referencedRelation: "dietas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dieta_adesao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "dieta_adesao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      dietas: {
        Row: {
          aluno_id: string
          arquivo_url: string | null
          created_at: string
          dono: string
          id: string
          observacoes_gerais: string | null
          organization_id: string
          prescritor_registro: string | null
          publicado_por: string | null
          snapshot_conteudo: NonNullable<Json>
          status: string
          titulo: string
          updated_at: string
          versao_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          arquivo_url?: string | null
          created_at?: string
          dono?: string
          id?: string
          observacoes_gerais?: string | null
          organization_id: string
          prescritor_registro?: string | null
          publicado_por?: string | null
          snapshot_conteudo?: NonNullable<Json>
          status?: string
          titulo: string
          updated_at?: string
          versao_id?: string
        }
        Update: {
          aluno_id?: string
          arquivo_url?: string | null
          created_at?: string
          dono?: string
          id?: string
          observacoes_gerais?: string | null
          organization_id?: string
          prescritor_registro?: string | null
          publicado_por?: string | null
          snapshot_conteudo?: NonNullable<Json>
          status?: string
          titulo?: string
          updated_at?: string
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dietas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dietas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "dietas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      documentos_legais: {
        Row: {
          id: string
          publicado_em: string
          sha256: string
          tipo: Database["public"]["Enums"]["tipo_documento_legal"]
          versao: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          publicado_em?: string
          sha256: string
          tipo: Database["public"]["Enums"]["tipo_documento_legal"]
          versao: string
        }
        Update: {
          id?: string
          publicado_em?: string
          sha256?: string
          tipo?: Database["public"]["Enums"]["tipo_documento_legal"]
          versao?: string
        }
        Relationships: []
      }
      equipamentos: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      equipe_arkefit: {
        Row: {
          ativo: boolean
          atualizado_por: string | null
          created_at: string
          cref: string | null
          crn: string | null
          mentor: boolean
          niveis: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          atualizado_por?: string | null
          created_at?: string
          cref?: string | null
          crn?: string | null
          mentor?: boolean
          niveis?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          ativo?: boolean
          atualizado_por?: string | null
          created_at?: string
          cref?: string | null
          crn?: string | null
          mentor?: boolean
          niveis?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      equipe_arkefit_cadastro: {
        Row: {
          agencia: string | null
          atualizado_por: string | null
          banco: string | null
          cargo: string | null
          conta: string | null
          conta_tipo: string | null
          cpf: string | null
          created_at: string
          ctps_numero: string | null
          ctps_serie: string | null
          data_entrada: string | null
          data_nascimento: string | null
          data_saida: string | null
          email_contato: string | null
          endereco_bairro: string | null
          endereco_cep: string | null
          endereco_cidade: string | null
          endereco_complemento: string | null
          endereco_logradouro: string | null
          endereco_numero: string | null
          endereco_uf: string | null
          estado_civil: string | null
          nacionalidade: string | null
          naturalidade_cidade: string | null
          naturalidade_uf: string | null
          nome_completo: string
          nome_mae: string | null
          nome_pai: string | null
          nome_social: string | null
          observacoes: string | null
          participacao_capital: number | null
          pis_pasep_nit: string | null
          pix_chave: string | null
          pix_tipo: string | null
          pj_cnpj: string | null
          pj_razao_social: string | null
          profissao: string | null
          regime_bens: string | null
          remuneracao_mensal: number | null
          rg_data_emissao: string | null
          rg_numero: string | null
          rg_orgao_emissor: string | null
          rg_uf: string | null
          socio_administrador: boolean | null
          telefone: string | null
          titulo_eleitor: string | null
          updated_at: string
          user_id: string
          vinculo_tipo: string | null
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          atualizado_por?: string | null
          banco?: string | null
          cargo?: string | null
          conta?: string | null
          conta_tipo?: string | null
          cpf?: string | null
          created_at?: string
          ctps_numero?: string | null
          ctps_serie?: string | null
          data_entrada?: string | null
          data_nascimento?: string | null
          data_saida?: string | null
          email_contato?: string | null
          endereco_bairro?: string | null
          endereco_cep?: string | null
          endereco_cidade?: string | null
          endereco_complemento?: string | null
          endereco_logradouro?: string | null
          endereco_numero?: string | null
          endereco_uf?: string | null
          estado_civil?: string | null
          nacionalidade?: string | null
          naturalidade_cidade?: string | null
          naturalidade_uf?: string | null
          nome_completo: string
          nome_mae?: string | null
          nome_pai?: string | null
          nome_social?: string | null
          observacoes?: string | null
          participacao_capital?: number | null
          pis_pasep_nit?: string | null
          pix_chave?: string | null
          pix_tipo?: string | null
          pj_cnpj?: string | null
          pj_razao_social?: string | null
          profissao?: string | null
          regime_bens?: string | null
          remuneracao_mensal?: number | null
          rg_data_emissao?: string | null
          rg_numero?: string | null
          rg_orgao_emissor?: string | null
          rg_uf?: string | null
          socio_administrador?: boolean | null
          telefone?: string | null
          titulo_eleitor?: string | null
          updated_at?: string
          user_id: string
          vinculo_tipo?: string | null
        }
        Update: {
          agencia?: string | null
          atualizado_por?: string | null
          banco?: string | null
          cargo?: string | null
          conta?: string | null
          conta_tipo?: string | null
          cpf?: string | null
          created_at?: string
          ctps_numero?: string | null
          ctps_serie?: string | null
          data_entrada?: string | null
          data_nascimento?: string | null
          data_saida?: string | null
          email_contato?: string | null
          endereco_bairro?: string | null
          endereco_cep?: string | null
          endereco_cidade?: string | null
          endereco_complemento?: string | null
          endereco_logradouro?: string | null
          endereco_numero?: string | null
          endereco_uf?: string | null
          estado_civil?: string | null
          nacionalidade?: string | null
          naturalidade_cidade?: string | null
          naturalidade_uf?: string | null
          nome_completo?: string
          nome_mae?: string | null
          nome_pai?: string | null
          nome_social?: string | null
          observacoes?: string | null
          participacao_capital?: number | null
          pis_pasep_nit?: string | null
          pix_chave?: string | null
          pix_tipo?: string | null
          pj_cnpj?: string | null
          pj_razao_social?: string | null
          profissao?: string | null
          regime_bens?: string | null
          remuneracao_mensal?: number | null
          rg_data_emissao?: string | null
          rg_numero?: string | null
          rg_orgao_emissor?: string | null
          rg_uf?: string | null
          socio_administrador?: boolean | null
          telefone?: string | null
          titulo_eleitor?: string | null
          updated_at?: string
          user_id?: string
          vinculo_tipo?: string | null
        }
        Relationships: []
      }
      execucoes_agendadas: {
        Row: {
          nome: string
          ultima_ok: string | null
          ultimo_erro: string | null
          ultimo_erro_em: string | null
        }
        ComputedFields: never
        Insert: {
          nome: string
          ultima_ok?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
        }
        Update: {
          nome?: string
          ultima_ok?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
        }
        Relationships: []
      }
      exercicios_biblioteca: {
        Row: {
          ativo: boolean
          created_at: string
          descanso_padrao_seg: number
          descricao_execucao: string | null
          equipamento: string | null
          gif_feminino_url: string | null
          gif_masculino_url: string | null
          gif_url: string | null
          grupo_muscular: string
          grupos_musculares: string[]
          id: string
          locais: string[]
          nome: string
          observacoes: string | null
          organization_id: string | null
          origem: string
          repeticoes_padrao: string
          series_padrao: number
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          descanso_padrao_seg?: number
          descricao_execucao?: string | null
          equipamento?: string | null
          gif_feminino_url?: string | null
          gif_masculino_url?: string | null
          gif_url?: string | null
          grupo_muscular: string
          grupos_musculares?: string[]
          id?: string
          locais?: string[]
          nome: string
          observacoes?: string | null
          organization_id?: string | null
          origem?: string
          repeticoes_padrao?: string
          series_padrao?: number
          video_url?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descanso_padrao_seg?: number
          descricao_execucao?: string | null
          equipamento?: string | null
          gif_feminino_url?: string | null
          gif_masculino_url?: string | null
          gif_url?: string | null
          grupo_muscular?: string
          grupos_musculares?: string[]
          id?: string
          locais?: string[]
          nome?: string
          observacoes?: string | null
          organization_id?: string | null
          origem?: string
          repeticoes_padrao?: string
          series_padrao?: number
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exercicios_biblioteca_equipamento_fkey"
            columns: ["equipamento"]
            isOneToOne: false
            referencedRelation: "equipamentos"
            referencedColumns: ["nome"]
          },
          {
            foreignKeyName: "exercicios_biblioteca_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "exercicios_biblioteca_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          organization_id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          organization_id: string
          post_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          organization_id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_comments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "feed_comments_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_likes: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_likes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "feed_likes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "feed_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_posts: {
        Row: {
          content: string
          created_at: string
          id: string
          image_url: string | null
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          organization_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "feed_posts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "feed_posts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fotos_rosto_pendentes: {
        Row: {
          aluno_id: string
          criada_em: string
          expira_em: string
          foto: string
          id: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          criada_em?: string
          expira_em?: string
          foto: string
          id?: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          criada_em?: string
          expira_em?: string
          foto?: string
          id?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fotos_rosto_pendentes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fotos_rosto_pendentes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "fotos_rosto_pendentes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      freio_chamadas: {
        Row: {
          chave: string
          criado_em: string
          id: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          criado_em?: string
          id?: number
        }
        Update: {
          chave?: string
          criado_em?: string
          id?: number
        }
        Relationships: []
      }
      gateway_comandos: {
        Row: {
          aluno_id: string | null
          catraca_id: string
          concluido_em: string | null
          entregue_em: string | null
          erro: string | null
          expira_em: string
          id: string
          lote: string | null
          motivo: string | null
          organization_id: string
          parametros: NonNullable<Json>
          resultado: Json | null
          solicitado_em: string
          solicitado_por: string | null
          status: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          catraca_id: string
          concluido_em?: string | null
          entregue_em?: string | null
          erro?: string | null
          expira_em: string
          id?: string
          lote?: string | null
          motivo?: string | null
          organization_id: string
          parametros?: NonNullable<Json>
          resultado?: Json | null
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          tipo: string
        }
        Update: {
          aluno_id?: string | null
          catraca_id?: string
          concluido_em?: string | null
          entregue_em?: string | null
          erro?: string | null
          expira_em?: string
          id?: string
          lote?: string | null
          motivo?: string | null
          organization_id?: string
          parametros?: NonNullable<Json>
          resultado?: Json | null
          solicitado_em?: string
          solicitado_por?: string | null
          status?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_comandos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_comandos_catraca_id_fkey"
            columns: ["catraca_id"]
            isOneToOne: false
            referencedRelation: "organizacao_catracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_comandos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "gateway_comandos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_eventos: {
        Row: {
          catraca_id: string
          detalhe: string | null
          id: number
          ocorrido_em: string
          organization_id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          catraca_id: string
          detalhe?: string | null
          id?: number
          ocorrido_em?: string
          organization_id: string
          tipo: string
        }
        Update: {
          catraca_id?: string
          detalhe?: string | null
          id?: number
          ocorrido_em?: string
          organization_id?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "gateway_eventos_catraca_id_fkey"
            columns: ["catraca_id"]
            isOneToOne: false
            referencedRelation: "organizacao_catracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_eventos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "gateway_eventos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_telemetria: {
        Row: {
          cache_alunos: number
          capacidades: string[]
          catraca_id: string
          equipamentos: NonNullable<Json>
          estado: string | null
          fila_offline: number
          modelo: string | null
          organization_id: string
          ponte: Json | null
          reportado_em: string
          ultima_sincronizacao: string | null
          ultimo_erro: string | null
          ultimo_erro_em: string | null
          versao: string | null
        }
        ComputedFields: never
        Insert: {
          cache_alunos?: number
          capacidades?: string[]
          catraca_id: string
          equipamentos?: NonNullable<Json>
          estado?: string | null
          fila_offline?: number
          modelo?: string | null
          organization_id: string
          ponte?: Json | null
          reportado_em?: string
          ultima_sincronizacao?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
          versao?: string | null
        }
        Update: {
          cache_alunos?: number
          capacidades?: string[]
          catraca_id?: string
          equipamentos?: NonNullable<Json>
          estado?: string | null
          fila_offline?: number
          modelo?: string | null
          organization_id?: string
          ponte?: Json | null
          reportado_em?: string
          ultima_sincronizacao?: string | null
          ultimo_erro?: string | null
          ultimo_erro_em?: string | null
          versao?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gateway_telemetria_catraca_id_fkey"
            columns: ["catraca_id"]
            isOneToOne: true
            referencedRelation: "organizacao_catracas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gateway_telemetria_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "gateway_telemetria_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      grupos_musculares: {
        Row: {
          created_at: string
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      ia_chamadas: {
        Row: {
          agente: string
          feita_em: string
          id: number
          latencia_ms: number | null
          modelo: string
          organization_id: string | null
          resultado: string
          tokens_entrada: number | null
          tokens_saida: number | null
        }
        ComputedFields: never
        Insert: {
          agente: string
          feita_em?: string
          id?: number
          latencia_ms?: number | null
          modelo: string
          organization_id?: string | null
          resultado: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Update: {
          agente?: string
          feita_em?: string
          id?: number
          latencia_ms?: number | null
          modelo?: string
          organization_id?: string | null
          resultado?: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ia_chamadas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "ia_chamadas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ia_precos: {
        Row: {
          conferido_em: string
          entrada_usd_por_milhao: number
          fonte: string
          modelo: string
          saida_usd_por_milhao: number
        }
        ComputedFields: never
        Insert: {
          conferido_em: string
          entrada_usd_por_milhao: number
          fonte: string
          modelo: string
          saida_usd_por_milhao: number
        }
        Update: {
          conferido_em?: string
          entrada_usd_por_milhao?: number
          fonte?: string
          modelo?: string
          saida_usd_por_milhao?: number
        }
        Relationships: []
      }
      implantacao: {
        Row: {
          asaas_conferido_em: string | null
          concluida_em: string | null
          etapa_atual: string | null
          etapa_atual_desde: string | null
          iniciada_em: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asaas_conferido_em?: string | null
          concluida_em?: string | null
          etapa_atual?: string | null
          etapa_atual_desde?: string | null
          iniciada_em?: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          asaas_conferido_em?: string | null
          concluida_em?: string | null
          etapa_atual?: string | null
          etapa_atual_desde?: string | null
          iniciada_em?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "implantacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "implantacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      implantacao_chamados: {
        Row: {
          aberto_em: string
          acao: string | null
          concluido_em: string | null
          desfecho: string | null
          etapa: string
          id: string
          motivo: string
          organization_id: string
          prazo: string
          proxima_checagem: string | null
          responsavel_id: string | null
        }
        ComputedFields: never
        Insert: {
          aberto_em?: string
          acao?: string | null
          concluido_em?: string | null
          desfecho?: string | null
          etapa: string
          id?: string
          motivo: string
          organization_id: string
          prazo: string
          proxima_checagem?: string | null
          responsavel_id?: string | null
        }
        Update: {
          aberto_em?: string
          acao?: string | null
          concluido_em?: string | null
          desfecho?: string | null
          etapa?: string
          id?: string
          motivo?: string
          organization_id?: string
          prazo?: string
          proxima_checagem?: string | null
          responsavel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "implantacao_chamados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "implantacao_chamados_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      implantacao_mensagens: {
        Row: {
          chave: string
          criado_em: string
          destinatarios: number | null
          enviado_em: string | null
          erro: string | null
          etapa: string | null
          id: string
          motivo: string
          organization_id: string
          resend_id: string | null
          status: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          chave: string
          criado_em?: string
          destinatarios?: number | null
          enviado_em?: string | null
          erro?: string | null
          etapa?: string | null
          id?: string
          motivo: string
          organization_id: string
          resend_id?: string | null
          status?: string
          tipo: string
        }
        Update: {
          chave?: string
          criado_em?: string
          destinatarios?: number | null
          enviado_em?: string | null
          erro?: string | null
          etapa?: string | null
          id?: string
          motivo?: string
          organization_id?: string
          resend_id?: string | null
          status?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "implantacao_mensagens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "implantacao_mensagens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      importacoes_alunos: {
        Row: {
          arquivo_nome: string | null
          created_at: string
          criado_por: string | null
          id: string
          organization_id: string
          status: string
          total_linhas: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arquivo_nome?: string | null
          created_at?: string
          criado_por?: string | null
          id?: string
          organization_id: string
          status?: string
          total_linhas: number
          updated_at?: string
        }
        Update: {
          arquivo_nome?: string | null
          created_at?: string
          criado_por?: string | null
          id?: string
          organization_id?: string
          status?: string
          total_linhas?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "importacoes_alunos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "importacoes_alunos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      importacoes_alunos_linhas: {
        Row: {
          dados: NonNullable<Json>
          id: string
          importacao_id: string
          mensagem: string | null
          numero: number
          organization_id: string
          processado_em: string | null
          status: string
          user_id_criado: string | null
        }
        ComputedFields: never
        Insert: {
          dados: NonNullable<Json>
          id?: string
          importacao_id: string
          mensagem?: string | null
          numero: number
          organization_id: string
          processado_em?: string | null
          status?: string
          user_id_criado?: string | null
        }
        Update: {
          dados?: NonNullable<Json>
          id?: string
          importacao_id?: string
          mensagem?: string | null
          numero?: number
          organization_id?: string
          processado_em?: string | null
          status?: string
          user_id_criado?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "importacoes_alunos_linhas_importacao_id_fkey"
            columns: ["importacao_id"]
            isOneToOne: false
            referencedRelation: "importacoes_alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importacoes_alunos_linhas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "importacoes_alunos_linhas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos_financeiros: {
        Row: {
          categoria: string | null
          categoria_id: string | null
          contato: string | null
          created_at: string
          data: string
          data_pagamento: string | null
          descricao: string | null
          forma_pagamento: string | null
          id: string
          lancamento_origem_id: string | null
          organization_id: string
          origem_automatica: string | null
          recorrencia: Database["public"]["Enums"]["recorrencia_tipo"]
          registrado_por: string | null
          status: Database["public"]["Enums"]["lancamento_status"]
          tipo: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
          updated_at: string
          valor: number
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          categoria_id?: string | null
          contato?: string | null
          created_at?: string
          data?: string
          data_pagamento?: string | null
          descricao?: string | null
          forma_pagamento?: string | null
          id?: string
          lancamento_origem_id?: string | null
          organization_id: string
          origem_automatica?: string | null
          recorrencia?: Database["public"]["Enums"]["recorrencia_tipo"]
          registrado_por?: string | null
          status?: Database["public"]["Enums"]["lancamento_status"]
          tipo: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
          updated_at?: string
          valor: number
          vencimento?: string | null
        }
        Update: {
          categoria?: string | null
          categoria_id?: string | null
          contato?: string | null
          created_at?: string
          data?: string
          data_pagamento?: string | null
          descricao?: string | null
          forma_pagamento?: string | null
          id?: string
          lancamento_origem_id?: string | null
          organization_id?: string
          origem_automatica?: string | null
          recorrencia?: Database["public"]["Enums"]["recorrencia_tipo"]
          registrado_por?: string | null
          status?: Database["public"]["Enums"]["lancamento_status"]
          tipo?: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
          updated_at?: string
          valor?: number
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_financeiros_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_lancamento_origem_id_fkey"
            columns: ["lancamento_origem_id"]
            isOneToOne: false
            referencedRelation: "lancamentos_financeiros"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "lancamentos_financeiros_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          aula_experimental_em: string | null
          created_at: string
          criado_por: string | null
          email: string | null
          etapa: string
          etapa_desde: string
          id: string
          indicado_por_aluno_id: string | null
          motivo_perda: string | null
          nome: string
          observacao: string | null
          organization_id: string
          origem: string | null
          relacao: string | null
          responsavel_id: string | null
          telefone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aula_experimental_em?: string | null
          created_at?: string
          criado_por?: string | null
          email?: string | null
          etapa?: string
          etapa_desde?: string
          id?: string
          indicado_por_aluno_id?: string | null
          motivo_perda?: string | null
          nome: string
          observacao?: string | null
          organization_id: string
          origem?: string | null
          relacao?: string | null
          responsavel_id?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Update: {
          aula_experimental_em?: string | null
          created_at?: string
          criado_por?: string | null
          email?: string | null
          etapa?: string
          etapa_desde?: string
          id?: string
          indicado_por_aluno_id?: string | null
          motivo_perda?: string | null
          nome?: string
          observacao?: string | null
          organization_id?: string
          origem?: string | null
          relacao?: string | null
          responsavel_id?: string | null
          telefone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_indicado_por_aluno_id_fkey"
            columns: ["indicado_por_aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "leads_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads_comerciais: {
        Row: {
          academia: string | null
          agente_acionado_em: string | null
          agente_acionado_por: string | null
          agente_parou_em: string | null
          agente_parou_motivo: string | null
          aluno_id: string | null
          alunos_faixa: string | null
          apresentacao_em: string | null
          atualizado_em: string | null
          atualizado_por: string | null
          cidade: string | null
          created_at: string
          criado_por: string | null
          dia_avaliacao_id: string | null
          email: string | null
          email_enviado_em: string | null
          frente: string
          id: string
          interesse: string | null
          ip_hash: string | null
          mensagem: string | null
          motivo_perda: string | null
          nome: string | null
          observacoes_vendedor: string | null
          origem: string
          origem_detalhe: string | null
          parceira_id: string | null
          registro_profissional: string | null
          responsavel_id: string | null
          sistema_atual: string | null
          status: string
          status_desde: string
          telefone: string | null
          tipo_negocio: string | null
          token_parar: string
          uf: string | null
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          academia?: string | null
          agente_acionado_em?: string | null
          agente_acionado_por?: string | null
          agente_parou_em?: string | null
          agente_parou_motivo?: string | null
          aluno_id?: string | null
          alunos_faixa?: string | null
          apresentacao_em?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cidade?: string | null
          created_at?: string
          criado_por?: string | null
          dia_avaliacao_id?: string | null
          email?: string | null
          email_enviado_em?: string | null
          frente?: string
          id?: string
          interesse?: string | null
          ip_hash?: string | null
          mensagem?: string | null
          motivo_perda?: string | null
          nome?: string | null
          observacoes_vendedor?: string | null
          origem?: string
          origem_detalhe?: string | null
          parceira_id?: string | null
          registro_profissional?: string | null
          responsavel_id?: string | null
          sistema_atual?: string | null
          status?: string
          status_desde?: string
          telefone?: string | null
          tipo_negocio?: string | null
          token_parar?: string
          uf?: string | null
          valor_mensal?: number | null
        }
        Update: {
          academia?: string | null
          agente_acionado_em?: string | null
          agente_acionado_por?: string | null
          agente_parou_em?: string | null
          agente_parou_motivo?: string | null
          aluno_id?: string | null
          alunos_faixa?: string | null
          apresentacao_em?: string | null
          atualizado_em?: string | null
          atualizado_por?: string | null
          cidade?: string | null
          created_at?: string
          criado_por?: string | null
          dia_avaliacao_id?: string | null
          email?: string | null
          email_enviado_em?: string | null
          frente?: string
          id?: string
          interesse?: string | null
          ip_hash?: string | null
          mensagem?: string | null
          motivo_perda?: string | null
          nome?: string | null
          observacoes_vendedor?: string | null
          origem?: string
          origem_detalhe?: string | null
          parceira_id?: string | null
          registro_profissional?: string | null
          responsavel_id?: string | null
          sistema_atual?: string | null
          status?: string
          status_desde?: string
          telefone?: string | null
          tipo_negocio?: string | null
          token_parar?: string
          uf?: string | null
          valor_mensal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_comerciais_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_comerciais_dia_avaliacao_id_fkey"
            columns: ["dia_avaliacao_id"]
            isOneToOne: false
            referencedRelation: "dias_de_avaliacao"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_comerciais_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "leads_comerciais_parceira_id_fkey"
            columns: ["parceira_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      leads_comerciais_mensagens: {
        Row: {
          assunto: string | null
          categoria: string | null
          corpo: string | null
          enviado_em: string | null
          etapa: string
          id: string
          lead_id: string
          origem_texto: string | null
          resend_id: string | null
          reservado_em: string
          situacao: string
        }
        ComputedFields: never
        Insert: {
          assunto?: string | null
          categoria?: string | null
          corpo?: string | null
          enviado_em?: string | null
          etapa: string
          id?: string
          lead_id: string
          origem_texto?: string | null
          resend_id?: string | null
          reservado_em?: string
          situacao?: string
        }
        Update: {
          assunto?: string | null
          categoria?: string | null
          corpo?: string | null
          enviado_em?: string | null
          etapa?: string
          id?: string
          lead_id?: string
          origem_texto?: string | null
          resend_id?: string | null
          reservado_em?: string
          situacao?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_comerciais_mensagens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads_comerciais"
            referencedColumns: ["id"]
          },
        ]
      }
      leituras_posturais: {
        Row: {
          aceite_em: string | null
          aceite_sha256: string | null
          aceite_user_agent: string | null
          aceite_versao: string | null
          achados: NonNullable<Json>
          aluno_id: string | null
          avaliacao_id: string | null
          descartados: NonNullable<Json>
          feita_em: string
          feita_por: string | null
          fotos_guardadas: boolean
          id: string
          lead_comercial_id: string | null
          lead_id: string | null
          medidas: NonNullable<Json>
          observacao: string | null
          organization_id: string
          pontos: NonNullable<Json>
          silhueta: Json | null
          versao_regra: string
        }
        ComputedFields: never
        Insert: {
          aceite_em?: string | null
          aceite_sha256?: string | null
          aceite_user_agent?: string | null
          aceite_versao?: string | null
          achados?: NonNullable<Json>
          aluno_id?: string | null
          avaliacao_id?: string | null
          descartados?: NonNullable<Json>
          feita_em?: string
          feita_por?: string | null
          fotos_guardadas?: boolean
          id?: string
          lead_comercial_id?: string | null
          lead_id?: string | null
          medidas: NonNullable<Json>
          observacao?: string | null
          organization_id: string
          pontos: NonNullable<Json>
          silhueta?: Json | null
          versao_regra: string
        }
        Update: {
          aceite_em?: string | null
          aceite_sha256?: string | null
          aceite_user_agent?: string | null
          aceite_versao?: string | null
          achados?: NonNullable<Json>
          aluno_id?: string | null
          avaliacao_id?: string | null
          descartados?: NonNullable<Json>
          feita_em?: string
          feita_por?: string | null
          fotos_guardadas?: boolean
          id?: string
          lead_comercial_id?: string | null
          lead_id?: string | null
          medidas?: NonNullable<Json>
          observacao?: string | null
          organization_id?: string
          pontos?: NonNullable<Json>
          silhueta?: Json | null
          versao_regra?: string
        }
        Relationships: [
          {
            foreignKeyName: "leituras_posturais_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leituras_posturais_avaliacao_id_fkey"
            columns: ["avaliacao_id"]
            isOneToOne: false
            referencedRelation: "avaliacoes_fisicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leituras_posturais_lead_comercial_id_fkey"
            columns: ["lead_comercial_id"]
            isOneToOne: false
            referencedRelation: "leads_comerciais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leituras_posturais_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leituras_posturais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "leituras_posturais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      links_ativacao: {
        Row: {
          action_link: string
          code: string
          created_at: string
          expires_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_link: string
          code: string
          created_at?: string
          expires_at: string
          user_id?: string | null
        }
        Update: {
          action_link?: string
          code?: string
          created_at?: string
          expires_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      mapa_check_rota: {
        Row: {
          canal: string | null
          comentario: string | null
          created_at: string
          criado_por: string
          desfecho: string
          id: string
          item_id: string | null
          mapa_id: string
          marco: number
          media: number
          notas: NonNullable<Json>
          organization_id: string
          tarefa_id: string | null
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          comentario?: string | null
          created_at?: string
          criado_por: string
          desfecho: string
          id?: string
          item_id?: string | null
          mapa_id: string
          marco: number
          media: number
          notas: NonNullable<Json>
          organization_id: string
          tarefa_id?: string | null
        }
        Update: {
          canal?: string | null
          comentario?: string | null
          created_at?: string
          criado_por?: string
          desfecho?: string
          id?: string
          item_id?: string | null
          mapa_id?: string
          marco?: number
          media?: number
          notas?: NonNullable<Json>
          organization_id?: string
          tarefa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mapa_check_rota_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "ronda_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_check_rota_mapa_id_fkey"
            columns: ["mapa_id"]
            isOneToOne: false
            referencedRelation: "mapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_check_rota_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mapa_check_rota_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_check_rota_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      mapa_leitura_tokens: {
        Row: {
          created_at: string
          expira_em: string
          mapa_id: string
          organization_id: string
          token_sha256: string
          usado_em: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expira_em: string
          mapa_id: string
          organization_id: string
          token_sha256: string
          usado_em?: string | null
        }
        Update: {
          created_at?: string
          expira_em?: string
          mapa_id?: string
          organization_id?: string
          token_sha256?: string
          usado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mapa_leitura_tokens_mapa_id_fkey"
            columns: ["mapa_id"]
            isOneToOne: true
            referencedRelation: "mapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_leitura_tokens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mapa_leitura_tokens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mapa_respostas: {
        Row: {
          mapa_id: string
          organization_id: string
          respostas: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          mapa_id: string
          organization_id: string
          respostas: NonNullable<Json>
        }
        Update: {
          mapa_id?: string
          organization_id?: string
          respostas?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "mapa_respostas_mapa_id_fkey"
            columns: ["mapa_id"]
            isOneToOne: true
            referencedRelation: "mapas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_respostas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mapa_respostas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mapas: {
        Row: {
          aceite_em: string
          aceite_sha256: string | null
          aceite_user_agent: string | null
          aceite_versao: string
          aluno_id: string | null
          caminho: string | null
          faixa_idade: number | null
          id: string
          lead_comercial_id: string | null
          lead_id: string | null
          organization_id: string
          origem: string
          primeira_conquista: number | null
          primeiro_check: number
          respondido_em: string
          respondido_por: string | null
          tamanho: string
          versao_conteudo: string
        }
        ComputedFields: never
        Insert: {
          aceite_em?: string
          aceite_sha256?: string | null
          aceite_user_agent?: string | null
          aceite_versao: string
          aluno_id?: string | null
          caminho?: string | null
          faixa_idade?: number | null
          id?: string
          lead_comercial_id?: string | null
          lead_id?: string | null
          organization_id: string
          origem: string
          primeira_conquista?: number | null
          primeiro_check?: number
          respondido_em?: string
          respondido_por?: string | null
          tamanho: string
          versao_conteudo: string
        }
        Update: {
          aceite_em?: string
          aceite_sha256?: string | null
          aceite_user_agent?: string | null
          aceite_versao?: string
          aluno_id?: string | null
          caminho?: string | null
          faixa_idade?: number | null
          id?: string
          lead_comercial_id?: string | null
          lead_id?: string | null
          organization_id?: string
          origem?: string
          primeira_conquista?: number | null
          primeiro_check?: number
          respondido_em?: string
          respondido_por?: string | null
          tamanho?: string
          versao_conteudo?: string
        }
        Relationships: [
          {
            foreignKeyName: "mapas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapas_lead_comercial_id_fkey"
            columns: ["lead_comercial_id"]
            isOneToOne: false
            referencedRelation: "leads_comerciais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapas_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mapas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      matricula_publica_tentativas: {
        Row: {
          concluida: boolean
          created_at: string
          id: number
          ip_hash: string
          organization_id: string | null
        }
        ComputedFields: never
        Insert: {
          concluida?: boolean
          created_at?: string
          id?: number
          ip_hash: string
          organization_id?: string | null
        }
        Update: {
          concluida?: boolean
          created_at?: string
          id?: number
          ip_hash?: string
          organization_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matricula_publica_tentativas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "matricula_publica_tentativas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens_dieta: {
        Row: {
          aluno_id: string
          created_at: string
          dieta_id: string
          id: string
          lida: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_tipo_dieta"]
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          dieta_id: string
          id?: string
          lida?: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_tipo_dieta"]
        }
        Update: {
          aluno_id?: string
          created_at?: string
          dieta_id?: string
          id?: string
          lida?: boolean
          mensagem?: string
          organization_id?: string
          remetente_id?: string
          remetente_tipo?: Database["public"]["Enums"]["remetente_tipo_dieta"]
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_dieta_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_dieta_dieta_id_fkey"
            columns: ["dieta_id"]
            isOneToOne: false
            referencedRelation: "dietas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_dieta_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mensagens_dieta_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens_mentor: {
        Row: {
          aluno_id: string
          created_at: string
          id: string
          lida: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_mentor"]
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          id?: string
          lida?: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_mentor"]
        }
        Update: {
          aluno_id?: string
          created_at?: string
          id?: string
          lida?: boolean
          mensagem?: string
          organization_id?: string
          remetente_id?: string
          remetente_tipo?: Database["public"]["Enums"]["remetente_mentor"]
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_mentor_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_mentor_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mensagens_mentor_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens_treino: {
        Row: {
          aluno_id: string
          created_at: string
          id: string
          lida: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_tipo_treino"]
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          id?: string
          lida?: boolean
          mensagem: string
          organization_id: string
          remetente_id: string
          remetente_tipo: Database["public"]["Enums"]["remetente_tipo_treino"]
          video_url?: string | null
        }
        Update: {
          aluno_id?: string
          created_at?: string
          id?: string
          lida?: boolean
          mensagem?: string
          organization_id?: string
          remetente_id?: string
          remetente_tipo?: Database["public"]["Enums"]["remetente_tipo_treino"]
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_treino_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mensagens_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mensalidades: {
        Row: {
          aluno_id: string
          asaas_payment_id: string | null
          aviso_cobranca_d1_em: string | null
          aviso_cobranca_d3_em: string | null
          competencia: string
          created_at: string
          data_pagamento: string | null
          forma_pagamento:
            | Database["public"]["Enums"]["forma_pagamento_mensalidade"]
            | null
          id: string
          invoice_url: string | null
          matricula_id: string
          observacao: string | null
          organization_id: string
          status: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway: number | null
          updated_at: string
          valor: number
          valor_liquido_academia: number
          valor_repasse_arke: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          asaas_payment_id?: string | null
          aviso_cobranca_d1_em?: string | null
          aviso_cobranca_d3_em?: string | null
          competencia: string
          created_at?: string
          data_pagamento?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento_mensalidade"]
            | null
          id?: string
          invoice_url?: string | null
          matricula_id: string
          observacao?: string | null
          organization_id: string
          status?: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway?: number | null
          updated_at?: string
          valor: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
          vencimento: string
        }
        Update: {
          aluno_id?: string
          asaas_payment_id?: string | null
          aviso_cobranca_d1_em?: string | null
          aviso_cobranca_d3_em?: string | null
          competencia?: string
          created_at?: string
          data_pagamento?: string | null
          forma_pagamento?:
            | Database["public"]["Enums"]["forma_pagamento_mensalidade"]
            | null
          id?: string
          invoice_url?: string | null
          matricula_id?: string
          observacao?: string | null
          organization_id?: string
          status?: Database["public"]["Enums"]["status_mensalidade"]
          taxa_gateway?: number | null
          updated_at?: string
          valor?: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensalidades_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_matricula_id_fkey"
            columns: ["matricula_id"]
            isOneToOne: false
            referencedRelation: "aluno_matriculas_academia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensalidades_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "mensalidades_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      metrica_valores: {
        Row: {
          avaliacao_id: string
          created_at: string
          id: string
          metrica_id: string
          organization_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          avaliacao_id: string
          created_at?: string
          id?: string
          metrica_id: string
          organization_id: string
          valor?: number
        }
        Update: {
          avaliacao_id?: string
          created_at?: string
          id?: string
          metrica_id?: string
          organization_id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "metrica_valores_avaliacao_id_fkey"
            columns: ["avaliacao_id"]
            isOneToOne: false
            referencedRelation: "avaliacoes_fisicas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metrica_valores_metrica_id_fkey"
            columns: ["metrica_id"]
            isOneToOne: false
            referencedRelation: "metricas_customizadas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metrica_valores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "metrica_valores_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      metricas_customizadas: {
        Row: {
          aluno_id: string
          created_at: string
          criado_por: string | null
          id: string
          nome: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          criado_por?: string | null
          id?: string
          nome: string
          organization_id: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          nome?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "metricas_customizadas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "metricas_customizadas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "metricas_customizadas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      metricas_mrr_snapshot: {
        Row: {
          academias_ativas: number
          alunos_total: number
          arr_global: number
          assinaturas_ativas: number
          created_at: string
          data: string
          matriculas_ativas: number
          mrr_academia: number
          mrr_arke: number
          mrr_global: number
        }
        ComputedFields: never
        Insert: {
          academias_ativas?: number
          alunos_total?: number
          arr_global?: number
          assinaturas_ativas?: number
          created_at?: string
          data: string
          matriculas_ativas?: number
          mrr_academia?: number
          mrr_arke?: number
          mrr_global?: number
        }
        Update: {
          academias_ativas?: number
          alunos_total?: number
          arr_global?: number
          assinaturas_ativas?: number
          created_at?: string
          data?: string
          matriculas_ativas?: number
          mrr_academia?: number
          mrr_arke?: number
          mrr_global?: number
        }
        Relationships: []
      }
      modelo_dieta_refeicoes: {
        Row: {
          calorias_kcal: number | null
          carboidratos_g: number | null
          created_at: string
          gorduras_g: number | null
          horario_sugerido: string | null
          id: string
          itens: string | null
          itens_estruturados: Json | null
          modelo_id: string
          nome_refeicao: string
          ordem: number
          proteinas_g: number | null
        }
        ComputedFields: never
        Insert: {
          calorias_kcal?: number | null
          carboidratos_g?: number | null
          created_at?: string
          gorduras_g?: number | null
          horario_sugerido?: string | null
          id?: string
          itens?: string | null
          itens_estruturados?: Json | null
          modelo_id: string
          nome_refeicao: string
          ordem?: number
          proteinas_g?: number | null
        }
        Update: {
          calorias_kcal?: number | null
          carboidratos_g?: number | null
          created_at?: string
          gorduras_g?: number | null
          horario_sugerido?: string | null
          id?: string
          itens?: string | null
          itens_estruturados?: Json | null
          modelo_id?: string
          nome_refeicao?: string
          ordem?: number
          proteinas_g?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "modelo_dieta_refeicoes_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelos_dieta"
            referencedColumns: ["id"]
          },
        ]
      }
      modelo_treino_exercicios: {
        Row: {
          created_at: string
          descanso_seg: number
          descricao_execucao: string | null
          divisao: string
          equipamento: string | null
          exercicio_id: string | null
          gif_url: string | null
          grupo_muscular: string[]
          id: string
          modelo_id: string
          nome_exercicio: string
          observacoes: string | null
          ordem: number
          repeticoes: string
          series: number
          series_detalhe: Json | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descanso_seg?: number
          descricao_execucao?: string | null
          divisao?: string
          equipamento?: string | null
          exercicio_id?: string | null
          gif_url?: string | null
          grupo_muscular?: string[]
          id?: string
          modelo_id: string
          nome_exercicio: string
          observacoes?: string | null
          ordem?: number
          repeticoes?: string
          series?: number
          series_detalhe?: Json | null
          video_url?: string | null
        }
        Update: {
          created_at?: string
          descanso_seg?: number
          descricao_execucao?: string | null
          divisao?: string
          equipamento?: string | null
          exercicio_id?: string | null
          gif_url?: string | null
          grupo_muscular?: string[]
          id?: string
          modelo_id?: string
          nome_exercicio?: string
          observacoes?: string | null
          ordem?: number
          repeticoes?: string
          series?: number
          series_detalhe?: Json | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "modelo_treino_exercicios_exercicio_id_fkey"
            columns: ["exercicio_id"]
            isOneToOne: false
            referencedRelation: "exercicios_biblioteca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "modelo_treino_exercicios_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelos_treino"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_dieta: {
        Row: {
          biblioteca: string
          created_at: string
          criado_por: string | null
          id: string
          observacoes: string | null
          organization_id: string | null
          tipo: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          biblioteca?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          observacoes?: string | null
          organization_id?: string | null
          tipo?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          biblioteca?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          observacoes?: string | null
          organization_id?: string | null
          tipo?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelos_dieta_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "modelos_dieta_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      modelos_treino: {
        Row: {
          biblioteca: string
          created_at: string
          criado_por: string | null
          id: string
          organization_id: string | null
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          biblioteca?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          organization_id?: string | null
          titulo: string
          updated_at?: string
        }
        Update: {
          biblioteca?: string
          created_at?: string
          criado_por?: string | null
          id?: string
          organization_id?: string | null
          titulo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modelos_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "modelos_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          aluno_id: string | null
          asaas_invoice_id: string | null
          cancelada_em: string | null
          competencia: string
          created_at: string
          descricao: string
          emitida_em: string | null
          erro: string | null
          id: string
          numero: string | null
          organization_id: string
          origem: string
          origem_id: string
          pdf_url: string | null
          proxima_tentativa_em: string
          status: string
          tentativas: number
          updated_at: string
          valor: number
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          asaas_invoice_id?: string | null
          cancelada_em?: string | null
          competencia: string
          created_at?: string
          descricao: string
          emitida_em?: string | null
          erro?: string | null
          id?: string
          numero?: string | null
          organization_id: string
          origem: string
          origem_id: string
          pdf_url?: string | null
          proxima_tentativa_em?: string
          status?: string
          tentativas?: number
          updated_at?: string
          valor: number
          xml_url?: string | null
        }
        Update: {
          aluno_id?: string | null
          asaas_invoice_id?: string | null
          cancelada_em?: string | null
          competencia?: string
          created_at?: string
          descricao?: string
          emitida_em?: string | null
          erro?: string | null
          id?: string
          numero?: string | null
          organization_id?: string
          origem?: string
          origem_id?: string
          pdf_url?: string | null
          proxima_tentativa_em?: string
          status?: string
          tentativas?: number
          updated_at?: string
          valor?: number
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "notas_fiscais_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_catracas: {
        Row: {
          created_at: string
          delay_liberacao_seg: number
          device_token_hash: string | null
          driver: string | null
          id: string
          ip_address: string | null
          localizacao: string | null
          nome: string
          organization_id: string
          porta: number | null
          status: string
          token_gerado_em: string | null
          ultimo_heartbeat_em: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delay_liberacao_seg?: number
          device_token_hash?: string | null
          driver?: string | null
          id?: string
          ip_address?: string | null
          localizacao?: string | null
          nome: string
          organization_id: string
          porta?: number | null
          status?: string
          token_gerado_em?: string | null
          ultimo_heartbeat_em?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          delay_liberacao_seg?: number
          device_token_hash?: string | null
          driver?: string | null
          id?: string
          ip_address?: string | null
          localizacao?: string | null
          nome?: string
          organization_id?: string
          porta?: number | null
          status?: string
          token_gerado_em?: string | null
          ultimo_heartbeat_em?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_catracas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_catracas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_credenciais_parceiro: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          identificador: string | null
          organization_id: string
          parceiro: string
          segredos: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          identificador?: string | null
          organization_id: string
          parceiro: string
          segredos?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          identificador?: string | null
          organization_id?: string
          parceiro?: string
          segredos?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_credenciais_parceiro_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_credenciais_parceiro_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_encerramento_avisos: {
        Row: {
          email_em: string | null
          encerramento_id: string
          lote: string
          organization_id: string
          push_em: string | null
          reservado_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email_em?: string | null
          encerramento_id: string
          lote: string
          organization_id: string
          push_em?: string | null
          reservado_em?: string
          user_id: string
        }
        Update: {
          email_em?: string | null
          encerramento_id?: string
          lote?: string
          organization_id?: string
          push_em?: string | null
          reservado_em?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_encerramento_avisos_encerramento_id_fkey"
            columns: ["encerramento_id"]
            isOneToOne: false
            referencedRelation: "organizacao_encerramentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizacao_encerramento_avisos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_encerramento_avisos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_encerramentos: {
        Row: {
          alunos_avisados: number
          alunos_avisados_push: number
          arquivos_apagados: number | null
          asaas_anonimizados: number
          asaas_concluido_em: string | null
          asaas_cursor: string | null
          asaas_pendentes: number
          cobrancas_canceladas: number | null
          contas_apagadas: number | null
          eliminacao_em: string
          eliminada_em: string | null
          email_enviado_em: string | null
          encerrada_em: string | null
          erro: string | null
          etapa: string
          id: string
          iniciativa: string
          motivo: string
          organizacao_documento: string | null
          organizacao_nome: string
          organization_id: string | null
          registros_fiscais: number | null
          remocoes_agendadas: number | null
          remocoes_alunos: number | null
          remocoes_conferidas_em: string | null
          remocoes_manuais: number | null
          remocoes_manuais_confirmadas: number | null
          remocoes_remotas_confirmadas: number | null
          retirado_em: string | null
          retirado_por: string | null
          solicitado_em: string
          solicitado_por: string | null
          tentativas: number
          termino_em: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alunos_avisados?: number
          alunos_avisados_push?: number
          arquivos_apagados?: number | null
          asaas_anonimizados?: number
          asaas_concluido_em?: string | null
          asaas_cursor?: string | null
          asaas_pendentes?: number
          cobrancas_canceladas?: number | null
          contas_apagadas?: number | null
          eliminacao_em: string
          eliminada_em?: string | null
          email_enviado_em?: string | null
          encerrada_em?: string | null
          erro?: string | null
          etapa?: string
          id?: string
          iniciativa: string
          motivo: string
          organizacao_documento?: string | null
          organizacao_nome: string
          organization_id?: string | null
          registros_fiscais?: number | null
          remocoes_agendadas?: number | null
          remocoes_alunos?: number | null
          remocoes_conferidas_em?: string | null
          remocoes_manuais?: number | null
          remocoes_manuais_confirmadas?: number | null
          remocoes_remotas_confirmadas?: number | null
          retirado_em?: string | null
          retirado_por?: string | null
          solicitado_em?: string
          solicitado_por?: string | null
          tentativas?: number
          termino_em: string
          updated_at?: string
        }
        Update: {
          alunos_avisados?: number
          alunos_avisados_push?: number
          arquivos_apagados?: number | null
          asaas_anonimizados?: number
          asaas_concluido_em?: string | null
          asaas_cursor?: string | null
          asaas_pendentes?: number
          cobrancas_canceladas?: number | null
          contas_apagadas?: number | null
          eliminacao_em?: string
          eliminada_em?: string | null
          email_enviado_em?: string | null
          encerrada_em?: string | null
          erro?: string | null
          etapa?: string
          id?: string
          iniciativa?: string
          motivo?: string
          organizacao_documento?: string | null
          organizacao_nome?: string
          organization_id?: string | null
          registros_fiscais?: number | null
          remocoes_agendadas?: number | null
          remocoes_alunos?: number | null
          remocoes_conferidas_em?: string | null
          remocoes_manuais?: number | null
          remocoes_manuais_confirmadas?: number | null
          remocoes_remotas_confirmadas?: number | null
          retirado_em?: string | null
          retirado_por?: string | null
          solicitado_em?: string
          solicitado_por?: string | null
          tentativas?: number
          termino_em?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_encerramentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_encerramentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_fiscal: {
        Row: {
          aliquota_iss: number | null
          atualizado_por: string | null
          autenticacao: string | null
          autenticacao_enviada: boolean
          cadastro_enviado: boolean
          cidade: string | null
          created_at: string
          emissao_ativa: boolean
          emissao_ativa_desde: string | null
          observacoes: string | null
          organization_id: string
          servico_municipal_codigo: string | null
          servico_municipal_id: string | null
          servico_municipal_nome: string | null
          uf: string | null
          updated_at: string
          verificado_em: string | null
        }
        ComputedFields: never
        Insert: {
          aliquota_iss?: number | null
          atualizado_por?: string | null
          autenticacao?: string | null
          autenticacao_enviada?: boolean
          cadastro_enviado?: boolean
          cidade?: string | null
          created_at?: string
          emissao_ativa?: boolean
          emissao_ativa_desde?: string | null
          observacoes?: string | null
          organization_id: string
          servico_municipal_codigo?: string | null
          servico_municipal_id?: string | null
          servico_municipal_nome?: string | null
          uf?: string | null
          updated_at?: string
          verificado_em?: string | null
        }
        Update: {
          aliquota_iss?: number | null
          atualizado_por?: string | null
          autenticacao?: string | null
          autenticacao_enviada?: boolean
          cadastro_enviado?: boolean
          cidade?: string | null
          created_at?: string
          emissao_ativa?: boolean
          emissao_ativa_desde?: string | null
          observacoes?: string | null
          organization_id?: string
          servico_municipal_codigo?: string | null
          servico_municipal_id?: string | null
          servico_municipal_nome?: string | null
          uf?: string | null
          updated_at?: string
          verificado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_fiscal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_fiscal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_numeracao_catraca: {
        Row: {
          organization_id: string
          ultimo: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          organization_id: string
          ultimo?: number
          updated_at?: string
        }
        Update: {
          organization_id?: string
          ultimo?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_numeracao_catraca_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_numeracao_catraca_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_segredo_checkin: {
        Row: {
          criado_em: string
          organization_id: string
          segredo: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          organization_id: string
          segredo?: string
        }
        Update: {
          criado_em?: string
          organization_id?: string
          segredo?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_segredo_checkin_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_segredo_checkin_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacao_status_historico: {
        Row: {
          alterado_por: string | null
          created_at: string
          id: string
          organization_id: string
          plano_b2b: Database["public"]["Enums"]["plano_b2b"] | null
          status_anterior: Database["public"]["Enums"]["org_status"] | null
          status_novo: Database["public"]["Enums"]["org_status"]
        }
        ComputedFields: never
        Insert: {
          alterado_por?: string | null
          created_at?: string
          id?: string
          organization_id: string
          plano_b2b?: Database["public"]["Enums"]["plano_b2b"] | null
          status_anterior?: Database["public"]["Enums"]["org_status"] | null
          status_novo: Database["public"]["Enums"]["org_status"]
        }
        Update: {
          alterado_por?: string | null
          created_at?: string
          id?: string
          organization_id?: string
          plano_b2b?: Database["public"]["Enums"]["plano_b2b"] | null
          status_anterior?: Database["public"]["Enums"]["org_status"] | null
          status_novo?: Database["public"]["Enums"]["org_status"]
        }
        Relationships: [
          {
            foreignKeyName: "organizacao_status_historico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organizacao_status_historico_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          coordenador: boolean
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coordenador?: boolean
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          user_id: string
        }
        Update: {
          coordenador?: boolean
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_planos_precificacao: {
        Row: {
          created_at: string
          id: string
          markup_pct: number
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          organization_id: string
          repasse_tipo: string | null
          repasse_valor: number | null
          updated_at: string
          valor_varejo: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          markup_pct?: number
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          organization_id: string
          repasse_tipo?: string | null
          repasse_valor?: number | null
          updated_at?: string
          valor_varejo: number
        }
        Update: {
          created_at?: string
          id?: string
          markup_pct?: number
          nivel_atacado?: Database["public"]["Enums"]["nivel_atacado"]
          organization_id?: string
          repasse_tipo?: string | null
          repasse_valor?: number | null
          updated_at?: string
          valor_varejo?: number
        }
        Relationships: [
          {
            foreignKeyName: "organization_planos_precificacao_nivel_atacado_fkey"
            columns: ["nivel_atacado"]
            isOneToOne: false
            referencedRelation: "planos_atacado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_planos_precificacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "organization_planos_precificacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          asaas_conta_id: string | null
          asaas_conta_origem: string | null
          asaas_conta_status: string | null
          asaas_conta_status_em: string | null
          asaas_customer_id_b2b: string | null
          asaas_subscription_id_b2b: string | null
          asaas_wallet_id: string | null
          bairro: string | null
          cep: string | null
          chave_pix_parceira: string | null
          chave_pix_tipo_parceira: string | null
          cidade: string | null
          cnpj_cpf: string | null
          cobranca_conta_academia: boolean
          comissao_parceira_percentual: number | null
          complemento: string | null
          cor_marca: string | null
          created_at: string
          email_contato: string | null
          endereco: string | null
          especialidade_profissional:
            | Database["public"]["Enums"]["app_role"]
            | null
          faturamento_mensal: number | null
          ficticia: boolean
          forma_recebimento_parceira: string | null
          icone_app_192_url: string | null
          icone_app_512_url: string | null
          id: string
          limite_alunos: number | null
          logo_url: string | null
          logradouro: string | null
          mapa_tamanho: string
          markup_padrao_pct: number
          metodo_direto: boolean
          nome: string
          numero: string | null
          onboarding_completed: boolean
          onboarding_concluido_em: string | null
          onboarding_equipe_dispensada: boolean
          parceira: boolean
          plano_b2b: Database["public"]["Enums"]["plano_b2b"]
          provedor_pagamento: string
          razao_social: string | null
          repasse_tipo: string
          repasse_valor: number | null
          responsavel_nascimento: string | null
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          telefone: string | null
          tipo: Database["public"]["Enums"]["organization_tipo"]
          tipo_empresa: string | null
          trial_vencimento: string | null
          uf: string | null
          updated_at: string
          valor_mensal_b2b: number | null
        }
        ComputedFields: never
        Insert: {
          asaas_conta_id?: string | null
          asaas_conta_origem?: string | null
          asaas_conta_status?: string | null
          asaas_conta_status_em?: string | null
          asaas_customer_id_b2b?: string | null
          asaas_subscription_id_b2b?: string | null
          asaas_wallet_id?: string | null
          bairro?: string | null
          cep?: string | null
          chave_pix_parceira?: string | null
          chave_pix_tipo_parceira?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          cobranca_conta_academia?: boolean
          comissao_parceira_percentual?: number | null
          complemento?: string | null
          cor_marca?: string | null
          created_at?: string
          email_contato?: string | null
          endereco?: string | null
          especialidade_profissional?:
            | Database["public"]["Enums"]["app_role"]
            | null
          faturamento_mensal?: number | null
          ficticia?: boolean
          forma_recebimento_parceira?: string | null
          icone_app_192_url?: string | null
          icone_app_512_url?: string | null
          id?: string
          limite_alunos?: number | null
          logo_url?: string | null
          logradouro?: string | null
          mapa_tamanho?: string
          markup_padrao_pct?: number
          metodo_direto?: boolean
          nome: string
          numero?: string | null
          onboarding_completed?: boolean
          onboarding_concluido_em?: string | null
          onboarding_equipe_dispensada?: boolean
          parceira?: boolean
          plano_b2b?: Database["public"]["Enums"]["plano_b2b"]
          provedor_pagamento?: string
          razao_social?: string | null
          repasse_tipo?: string
          repasse_valor?: number | null
          responsavel_nascimento?: string | null
          slug: string
          status?: Database["public"]["Enums"]["org_status"]
          telefone?: string | null
          tipo?: Database["public"]["Enums"]["organization_tipo"]
          tipo_empresa?: string | null
          trial_vencimento?: string | null
          uf?: string | null
          updated_at?: string
          valor_mensal_b2b?: number | null
        }
        Update: {
          asaas_conta_id?: string | null
          asaas_conta_origem?: string | null
          asaas_conta_status?: string | null
          asaas_conta_status_em?: string | null
          asaas_customer_id_b2b?: string | null
          asaas_subscription_id_b2b?: string | null
          asaas_wallet_id?: string | null
          bairro?: string | null
          cep?: string | null
          chave_pix_parceira?: string | null
          chave_pix_tipo_parceira?: string | null
          cidade?: string | null
          cnpj_cpf?: string | null
          cobranca_conta_academia?: boolean
          comissao_parceira_percentual?: number | null
          complemento?: string | null
          cor_marca?: string | null
          created_at?: string
          email_contato?: string | null
          endereco?: string | null
          especialidade_profissional?:
            | Database["public"]["Enums"]["app_role"]
            | null
          faturamento_mensal?: number | null
          ficticia?: boolean
          forma_recebimento_parceira?: string | null
          icone_app_192_url?: string | null
          icone_app_512_url?: string | null
          id?: string
          limite_alunos?: number | null
          logo_url?: string | null
          logradouro?: string | null
          mapa_tamanho?: string
          markup_padrao_pct?: number
          metodo_direto?: boolean
          nome?: string
          numero?: string | null
          onboarding_completed?: boolean
          onboarding_concluido_em?: string | null
          onboarding_equipe_dispensada?: boolean
          parceira?: boolean
          plano_b2b?: Database["public"]["Enums"]["plano_b2b"]
          provedor_pagamento?: string
          razao_social?: string | null
          repasse_tipo?: string
          repasse_valor?: number | null
          responsavel_nascimento?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["org_status"]
          telefone?: string | null
          tipo?: Database["public"]["Enums"]["organization_tipo"]
          tipo_empresa?: string | null
          trial_vencimento?: string | null
          uf?: string | null
          updated_at?: string
          valor_mensal_b2b?: number | null
        }
        Relationships: []
      }
      pagamentos: {
        Row: {
          aluno_assinatura_id: string
          asaas_payment_id: string | null
          created_at: string
          data_pagamento: string | null
          id: string
          invoice_url: string | null
          organization_id: string
          status: Database["public"]["Enums"]["pagamento_status"]
          taxa_gateway: number | null
          updated_at: string
          valor: number
          valor_liquido_academia: number
          valor_repasse_arke: number
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_assinatura_id: string
          asaas_payment_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          id?: string
          invoice_url?: string | null
          organization_id: string
          status?: Database["public"]["Enums"]["pagamento_status"]
          taxa_gateway?: number | null
          updated_at?: string
          valor: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
          vencimento?: string | null
        }
        Update: {
          aluno_assinatura_id?: string
          asaas_payment_id?: string | null
          created_at?: string
          data_pagamento?: string | null
          id?: string
          invoice_url?: string | null
          organization_id?: string
          status?: Database["public"]["Enums"]["pagamento_status"]
          taxa_gateway?: number | null
          updated_at?: string
          valor?: number
          valor_liquido_academia?: number
          valor_repasse_arke?: number
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_aluno_assinatura_id_fkey"
            columns: ["aluno_assinatura_id"]
            isOneToOne: false
            referencedRelation: "aluno_assinaturas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      pesquisa_mercado_emails: {
        Row: {
          conhecer_autorizado_em: string | null
          email: string
          id: string
          resultado_autorizado_em: string | null
        }
        ComputedFields: never
        Insert: {
          conhecer_autorizado_em?: string | null
          email: string
          id?: string
          resultado_autorizado_em?: string | null
        }
        Update: {
          conhecer_autorizado_em?: string | null
          email?: string
          id?: string
          resultado_autorizado_em?: string | null
        }
        Relationships: []
      }
      pesquisa_mercado_respostas: {
        Row: {
          id: string
          respondida_em: string
          respostas: NonNullable<Json>
          versao: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          respondida_em?: string
          respostas: NonNullable<Json>
          versao: number
        }
        Update: {
          id?: string
          respondida_em?: string
          respostas?: NonNullable<Json>
          versao?: number
        }
        Relationships: []
      }
      pesquisa_satisfacao: {
        Row: {
          aluno_id: string
          comentario: string | null
          created_at: string
          id: string
          nota: number | null
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota?: number | null
          organization_id: string
        }
        Update: {
          aluno_id?: string
          comentario?: string | null
          created_at?: string
          id?: string
          nota?: number | null
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pesquisa_satisfacao_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesquisa_satisfacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "pesquisa_satisfacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      plano_contas: {
        Row: {
          ativo: boolean
          categoria_pai_id: string | null
          created_at: string
          id: string
          nome: string
          organization_id: string
          tipo: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria_pai_id?: string | null
          created_at?: string
          id?: string
          nome: string
          organization_id: string
          tipo: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
        }
        Update: {
          ativo?: boolean
          categoria_pai_id?: string | null
          created_at?: string
          id?: string
          nome?: string
          organization_id?: string
          tipo?: Database["public"]["Enums"]["lancamento_financeiro_tipo"]
        }
        Relationships: [
          {
            foreignKeyName: "plano_contas_categoria_pai_id_fkey"
            columns: ["categoria_pai_id"]
            isOneToOne: false
            referencedRelation: "plano_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "plano_contas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "plano_contas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_academia: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          id: string
          nome: string
          organization_id: string
          periodicidade: Database["public"]["Enums"]["periodicidade_plano_academia"]
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          nome: string
          organization_id: string
          periodicidade: Database["public"]["Enums"]["periodicidade_plano_academia"]
          updated_at?: string
          valor: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          id?: string
          nome?: string
          organization_id?: string
          periodicidade?: Database["public"]["Enums"]["periodicidade_plano_academia"]
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "planos_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "planos_academia_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      planos_atacado: {
        Row: {
          custo_mensal: number
          descricao: string | null
          disponivel: boolean
          id: Database["public"]["Enums"]["nivel_atacado"]
          nome: string
          valor_sugerido_varejo: number
        }
        ComputedFields: never
        Insert: {
          custo_mensal: number
          descricao?: string | null
          disponivel?: boolean
          id: Database["public"]["Enums"]["nivel_atacado"]
          nome: string
          valor_sugerido_varejo: number
        }
        Update: {
          custo_mensal?: number
          descricao?: string | null
          disponivel?: boolean
          id?: Database["public"]["Enums"]["nivel_atacado"]
          nome?: string
          valor_sugerido_varejo?: number
        }
        Relationships: []
      }
      planos_b2b_precos: {
        Row: {
          limite_alunos: number | null
          plano: Database["public"]["Enums"]["plano_b2b"]
          updated_at: string
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          limite_alunos?: number | null
          plano: Database["public"]["Enums"]["plano_b2b"]
          updated_at?: string
          valor_mensal?: number | null
        }
        Update: {
          limite_alunos?: number | null
          plano?: Database["public"]["Enums"]["plano_b2b"]
          updated_at?: string
          valor_mensal?: number | null
        }
        Relationships: []
      }
      plataforma_config: {
        Row: {
          chave: string
          created_at: string
          descricao: string | null
          id: string
          updated_at: string
          updated_by: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          created_at?: string
          descricao?: string | null
          id?: string
          updated_at?: string
          updated_by?: string | null
          valor: number
        }
        Update: {
          chave?: string
          created_at?: string
          descricao?: string | null
          id?: string
          updated_at?: string
          updated_by?: string | null
          valor?: number
        }
        Relationships: []
      }
      plataforma_textos: {
        Row: {
          chave: string
          descricao: string | null
          updated_at: string
          updated_by: string | null
          valor: string | null
        }
        ComputedFields: never
        Insert: {
          chave: string
          descricao?: string | null
          updated_at?: string
          updated_by?: string | null
          valor?: string | null
        }
        Update: {
          chave?: string
          descricao?: string | null
          updated_at?: string
          updated_by?: string | null
          valor?: string | null
        }
        Relationships: []
      }
      preconsultas_metodo: {
        Row: {
          aluno_id: string
          cintura_cm: number | null
          como_esta: string | null
          conquistas: string | null
          consulta_id: string
          dificuldades: string | null
          energia: number | null
          id: string
          leitura_postural_id: string | null
          organization_id: string
          peso_kg: number | null
          respondida_em: string
          sono: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          cintura_cm?: number | null
          como_esta?: string | null
          conquistas?: string | null
          consulta_id: string
          dificuldades?: string | null
          energia?: number | null
          id?: string
          leitura_postural_id?: string | null
          organization_id: string
          peso_kg?: number | null
          respondida_em?: string
          sono?: number | null
          updated_at?: string
        }
        Update: {
          aluno_id?: string
          cintura_cm?: number | null
          como_esta?: string | null
          conquistas?: string | null
          consulta_id?: string
          dificuldades?: string | null
          energia?: number | null
          id?: string
          leitura_postural_id?: string | null
          organization_id?: string
          peso_kg?: number | null
          respondida_em?: string
          sono?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "preconsultas_metodo_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preconsultas_metodo_consulta_id_fkey"
            columns: ["consulta_id"]
            isOneToOne: true
            referencedRelation: "consultas_metodo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preconsultas_metodo_leitura_postural_id_fkey"
            columns: ["leitura_postural_id"]
            isOneToOne: false
            referencedRelation: "leituras_posturais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preconsultas_metodo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "preconsultas_metodo_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      presencas: {
        Row: {
          aluno_id: string
          dia: string
          id: string
          organization_id: string
          origem: string
          registrada_em: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          dia?: string
          id?: string
          organization_id: string
          origem?: string
          registrada_em?: string
        }
        Update: {
          aluno_id?: string
          dia?: string
          id?: string
          organization_id?: string
          origem?: string
          registrada_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "presencas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "presencas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "presencas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      prime_eventos: {
        Row: {
          dados: NonNullable<Json>
          evento: string
          id: string
          prime_id: string
          quando: string | null
          recebido_em: string
        }
        ComputedFields: never
        Insert: {
          dados?: NonNullable<Json>
          evento: string
          id?: string
          prime_id: string
          quando?: string | null
          recebido_em?: string
        }
        Update: {
          dados?: NonNullable<Json>
          evento?: string
          id?: string
          prime_id?: string
          quando?: string | null
          recebido_em?: string
        }
        Relationships: []
      }
      produtos_loja: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string | null
          estoque: number | null
          id: string
          nome: string
          organization_id: string
          preco: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          nome: string
          organization_id: string
          preco: number
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string | null
          estoque?: number | null
          id?: string
          nome?: string
          organization_id?: string
          preco?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "produtos_loja_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "produtos_loja_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bairro: string | null
          cep: string | null
          cidade: string | null
          complemento: string | null
          cpf: string | null
          created_at: string
          endereco_numero: string | null
          full_name: string
          id: string
          lembretes_de_treino: boolean
          logradouro: string | null
          modelo_exercicio: string | null
          phone: string | null
          status: string
          uf: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string
          endereco_numero?: string | null
          full_name?: string
          id?: string
          lembretes_de_treino?: boolean
          logradouro?: string | null
          modelo_exercicio?: string | null
          phone?: string | null
          status?: string
          uf?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          cpf?: string | null
          created_at?: string
          endereco_numero?: string | null
          full_name?: string
          id?: string
          lembretes_de_treino?: boolean
          logradouro?: string | null
          modelo_exercicio?: string | null
          phone?: string | null
          status?: string
          uf?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      razao_conciliacoes: {
        Row: {
          cobrancas_conferidas: number
          dia: string
          diferencas: NonNullable<Json>
          executada_em: string
          id: string
          movimentos_provedor: number
          organization_id: string | null
          situacao: string
        }
        ComputedFields: never
        Insert: {
          cobrancas_conferidas?: number
          dia: string
          diferencas?: NonNullable<Json>
          executada_em?: string
          id?: string
          movimentos_provedor?: number
          organization_id?: string | null
          situacao: string
        }
        Update: {
          cobrancas_conferidas?: number
          dia?: string
          diferencas?: NonNullable<Json>
          executada_em?: string
          id?: string
          movimentos_provedor?: number
          organization_id?: string | null
          situacao?: string
        }
        Relationships: []
      }
      razao_contas: {
        Row: {
          codigo_cosif: string | null
          criado_em: string
          id: string
          natureza: string
          organization_id: string | null
          provedor: string | null
          recurso: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          codigo_cosif?: string | null
          criado_em?: string
          id?: string
          natureza: string
          organization_id?: string | null
          provedor?: string | null
          recurso: string
          tipo: string
        }
        Update: {
          codigo_cosif?: string | null
          criado_em?: string
          id?: string
          natureza?: string
          organization_id?: string | null
          provedor?: string | null
          recurso?: string
          tipo?: string
        }
        Relationships: []
      }
      razao_falhas: {
        Row: {
          criado_em: string
          evento: string
          id: string
          origem_id: string
          origem_tabela: string
          sqlstate: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          evento: string
          id?: string
          origem_id: string
          origem_tabela: string
          sqlstate: string
        }
        Update: {
          criado_em?: string
          evento?: string
          id?: string
          origem_id?: string
          origem_tabela?: string
          sqlstate?: string
        }
        Relationships: []
      }
      razao_fechamentos: {
        Row: {
          fechado_em: string
          fechado_por: string | null
          mes: string
          pendencias_abertas: number
        }
        ComputedFields: never
        Insert: {
          fechado_em?: string
          fechado_por?: string | null
          mes: string
          pendencias_abertas?: number
        }
        Update: {
          fechado_em?: string
          fechado_por?: string | null
          mes?: string
          pendencias_abertas?: number
        }
        Relationships: []
      }
      razao_lancamentos: {
        Row: {
          competencia: string
          conta_id: string
          criado_em: string
          evento: string
          id: string
          liquidado_em: string | null
          origem_id: string
          origem_tabela: string
          provedor_ref: string | null
          transacao_id: string
          valor_centavos: number
        }
        ComputedFields: never
        Insert: {
          competencia: string
          conta_id: string
          criado_em?: string
          evento: string
          id?: string
          liquidado_em?: string | null
          origem_id: string
          origem_tabela: string
          provedor_ref?: string | null
          transacao_id: string
          valor_centavos: number
        }
        Update: {
          competencia?: string
          conta_id?: string
          criado_em?: string
          evento?: string
          id?: string
          liquidado_em?: string | null
          origem_id?: string
          origem_tabela?: string
          provedor_ref?: string | null
          transacao_id?: string
          valor_centavos?: number
        }
        Relationships: [
          {
            foreignKeyName: "razao_lancamentos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "razao_contas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "razao_lancamentos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "razao_saldos"
            referencedColumns: ["conta_id"]
          },
        ]
      }
      razao_pendencias: {
        Row: {
          acao: string | null
          centavos: number
          conciliacao_id: string | null
          criada_em: string
          desfecho: string | null
          desfecho_texto: string | null
          fechada_em: string | null
          id: string
          motivo: string
          organization_id: string | null
          prazo: string
          proxima_checagem: string | null
          referencia: string
          responsavel: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          centavos?: number
          conciliacao_id?: string | null
          criada_em?: string
          desfecho?: string | null
          desfecho_texto?: string | null
          fechada_em?: string | null
          id?: string
          motivo: string
          organization_id?: string | null
          prazo: string
          proxima_checagem?: string | null
          referencia: string
          responsavel?: string | null
          tipo: string
        }
        Update: {
          acao?: string | null
          centavos?: number
          conciliacao_id?: string | null
          criada_em?: string
          desfecho?: string | null
          desfecho_texto?: string | null
          fechada_em?: string | null
          id?: string
          motivo?: string
          organization_id?: string | null
          prazo?: string
          proxima_checagem?: string | null
          referencia?: string
          responsavel?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "razao_pendencias_conciliacao_id_fkey"
            columns: ["conciliacao_id"]
            isOneToOne: false
            referencedRelation: "razao_conciliacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      reconciliacoes_asaas: {
        Row: {
          assinaturas_orfas: number
          cobrancas_verificadas: number
          corrigidas: number
          detalhes: NonNullable<Json>
          divergencias: number
          erro: string | null
          executada_em: string
          id: number
          modo: string
        }
        ComputedFields: never
        Insert: {
          assinaturas_orfas?: number
          cobrancas_verificadas?: number
          corrigidas?: number
          detalhes?: NonNullable<Json>
          divergencias?: number
          erro?: string | null
          executada_em?: string
          id?: number
          modo: string
        }
        Update: {
          assinaturas_orfas?: number
          cobrancas_verificadas?: number
          corrigidas?: number
          detalhes?: NonNullable<Json>
          divergencias?: number
          erro?: string | null
          executada_em?: string
          id?: number
          modo?: string
        }
        Relationships: []
      }
      registro_habito: {
        Row: {
          agua_ml: number
          aluno_id: string
          created_at: string
          data: string
          id: string
          itens_consumidos: NonNullable<Json>
          organization_id: string
          refeicoes_concluidas: number[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agua_ml?: number
          aluno_id: string
          created_at?: string
          data?: string
          id?: string
          itens_consumidos?: NonNullable<Json>
          organization_id: string
          refeicoes_concluidas?: number[]
          updated_at?: string
        }
        Update: {
          agua_ml?: number
          aluno_id?: string
          created_at?: string
          data?: string
          id?: string
          itens_consumidos?: NonNullable<Json>
          organization_id?: string
          refeicoes_concluidas?: number[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "registro_habito_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_habito_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "registro_habito_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      registro_serie: {
        Row: {
          carga_kg: number | null
          concluida: boolean
          created_at: string
          exercicio_id: string | null
          exercicio_ordem: number
          id: string
          organization_id: string
          registro_treino_id: string
          repeticoes: number | null
          serie_numero: number
        }
        ComputedFields: never
        Insert: {
          carga_kg?: number | null
          concluida?: boolean
          created_at?: string
          exercicio_id?: string | null
          exercicio_ordem: number
          id?: string
          organization_id: string
          registro_treino_id: string
          repeticoes?: number | null
          serie_numero: number
        }
        Update: {
          carga_kg?: number | null
          concluida?: boolean
          created_at?: string
          exercicio_id?: string | null
          exercicio_ordem?: number
          id?: string
          organization_id?: string
          registro_treino_id?: string
          repeticoes?: number | null
          serie_numero?: number
        }
        Relationships: [
          {
            foreignKeyName: "registro_serie_exercicio_id_fkey"
            columns: ["exercicio_id"]
            isOneToOne: false
            referencedRelation: "exercicios_biblioteca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_serie_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "registro_serie_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_serie_registro_treino_id_fkey"
            columns: ["registro_treino_id"]
            isOneToOne: false
            referencedRelation: "registro_treino"
            referencedColumns: ["id"]
          },
        ]
      }
      registro_treino: {
        Row: {
          aluno_id: string
          concluido: boolean
          created_at: string
          data: string
          detalhes_execucao: NonNullable<Json>
          divisao: string | null
          duracao_min: number | null
          id: string
          organization_id: string
          treino_id: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          concluido?: boolean
          created_at?: string
          data?: string
          detalhes_execucao?: NonNullable<Json>
          divisao?: string | null
          duracao_min?: number | null
          id?: string
          organization_id: string
          treino_id?: string | null
        }
        Update: {
          aluno_id?: string
          concluido?: boolean
          created_at?: string
          data?: string
          detalhes_execucao?: NonNullable<Json>
          divisao?: string | null
          duracao_min?: number | null
          id?: string
          organization_id?: string
          treino_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registro_treino_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "registro_treino_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_treino_treino_id_fkey"
            columns: ["treino_id"]
            isOneToOne: false
            referencedRelation: "treinos"
            referencedColumns: ["id"]
          },
        ]
      }
      registro_treino_bem_estar: {
        Row: {
          created_at: string
          energia: number | null
          esforco_percebido: number | null
          observacao: string | null
          organization_id: string
          registro_treino_id: string
          sensacao: string | null
          sono: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          energia?: number | null
          esforco_percebido?: number | null
          observacao?: string | null
          organization_id: string
          registro_treino_id: string
          sensacao?: string | null
          sono?: number | null
        }
        Update: {
          created_at?: string
          energia?: number | null
          esforco_percebido?: number | null
          observacao?: string | null
          organization_id?: string
          registro_treino_id?: string
          sensacao?: string | null
          sono?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "registro_treino_bem_estar_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "registro_treino_bem_estar_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_treino_bem_estar_registro_treino_id_fkey"
            columns: ["registro_treino_id"]
            isOneToOne: true
            referencedRelation: "registro_treino"
            referencedColumns: ["id"]
          },
        ]
      }
      registros_acesso_aplicacao: {
        Row: {
          dia: string
          ip: unknown
          primeiro_em: string
          ultimo_em: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dia: string
          ip: unknown
          primeiro_em?: string
          ultimo_em?: string
          user_id: string
        }
        Update: {
          dia?: string
          ip?: unknown
          primeiro_em?: string
          ultimo_em?: string
          user_id?: string
        }
        Relationships: []
      }
      registros_acesso_preservacoes: {
        Row: {
          ate: string
          criado_em: string
          id: string
          ordem: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ate: string
          criado_em?: string
          id?: string
          ordem: string
          user_id: string
        }
        Update: {
          ate?: string
          criado_em?: string
          id?: string
          ordem?: string
          user_id?: string
        }
        Relationships: []
      }
      remocoes_fim_de_matricula: {
        Row: {
          agendada_para: string
          aluno_id: string
          cancelada_em: string | null
          created_at: string
          executada_em: string | null
          id: string
          identificador: string
          organization_id: string
        }
        ComputedFields: never
        Insert: {
          agendada_para: string
          aluno_id: string
          cancelada_em?: string | null
          created_at?: string
          executada_em?: string | null
          id?: string
          identificador: string
          organization_id: string
        }
        Update: {
          agendada_para?: string
          aluno_id?: string
          cancelada_em?: string | null
          created_at?: string
          executada_em?: string | null
          id?: string
          identificador?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remocoes_fim_de_matricula_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remocoes_fim_de_matricula_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "remocoes_fim_de_matricula_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      repasses_parceira: {
        Row: {
          asaas_transfer_id: string | null
          autorizado_em: string | null
          autorizado_por: string | null
          chave_pix_destino: string | null
          chave_pix_tipo_destino: string | null
          compensado_por: string | null
          created_at: string
          falha_motivo: string | null
          id: string
          motivo_segurado: string | null
          organization_id: string
          pago_em: string | null
          periodo: string
          saldo_anterior: number
          status: string
          tentativas: number
          transferencia_referencia: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          asaas_transfer_id?: string | null
          autorizado_em?: string | null
          autorizado_por?: string | null
          chave_pix_destino?: string | null
          chave_pix_tipo_destino?: string | null
          compensado_por?: string | null
          created_at?: string
          falha_motivo?: string | null
          id?: string
          motivo_segurado?: string | null
          organization_id: string
          pago_em?: string | null
          periodo: string
          saldo_anterior?: number
          status: string
          tentativas?: number
          transferencia_referencia?: string | null
          valor: number
        }
        Update: {
          asaas_transfer_id?: string | null
          autorizado_em?: string | null
          autorizado_por?: string | null
          chave_pix_destino?: string | null
          chave_pix_tipo_destino?: string | null
          compensado_por?: string | null
          created_at?: string
          falha_motivo?: string | null
          id?: string
          motivo_segurado?: string | null
          organization_id?: string
          pago_em?: string | null
          periodo?: string
          saldo_anterior?: number
          status?: string
          tentativas?: number
          transferencia_referencia?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "repasses_parceira_compensado_por_fkey"
            columns: ["compensado_por"]
            isOneToOne: false
            referencedRelation: "repasses_parceira"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasses_parceira_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "repasses_parceira_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      responsavel_aceites: {
        Row: {
          aceito_em: string
          aluno_id: string
          id: string
          organization_id: string
          pedido_id: string | null
          proposito: string
          responsavel_email: string
          responsavel_nome: string
          revogado_em: string | null
          revogado_por: string | null
          texto_sha256: string
          user_agent: string | null
          versao_texto: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string
          aluno_id: string
          id?: string
          organization_id: string
          pedido_id?: string | null
          proposito: string
          responsavel_email: string
          responsavel_nome: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256: string
          user_agent?: string | null
          versao_texto: string
        }
        Update: {
          aceito_em?: string
          aluno_id?: string
          id?: string
          organization_id?: string
          pedido_id?: string | null
          proposito?: string
          responsavel_email?: string
          responsavel_nome?: string
          revogado_em?: string | null
          revogado_por?: string | null
          texto_sha256?: string
          user_agent?: string | null
          versao_texto?: string
        }
        Relationships: [
          {
            foreignKeyName: "responsavel_aceites_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsavel_aceites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "responsavel_aceites_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsavel_aceites_pedido_id_fkey"
            columns: ["pedido_id"]
            isOneToOne: false
            referencedRelation: "responsavel_pedidos"
            referencedColumns: ["id"]
          },
        ]
      }
      responsavel_pedidos: {
        Row: {
          aluno_id: string
          cancelado_em: string | null
          criado_em: string
          enviado_em: string | null
          expira_em: string
          id: string
          organization_id: string
          pedido_pela: string
          pedido_por: string | null
          propositos: string[]
          respondido_em: string | null
          responsavel_email: string
          responsavel_nome: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          cancelado_em?: string | null
          criado_em?: string
          enviado_em?: string | null
          expira_em?: string
          id?: string
          organization_id: string
          pedido_pela: string
          pedido_por?: string | null
          propositos: string[]
          respondido_em?: string | null
          responsavel_email: string
          responsavel_nome: string
          token_hash?: string | null
        }
        Update: {
          aluno_id?: string
          cancelado_em?: string | null
          criado_em?: string
          enviado_em?: string | null
          expira_em?: string
          id?: string
          organization_id?: string
          pedido_pela?: string
          pedido_por?: string | null
          propositos?: string[]
          respondido_em?: string | null
          responsavel_email?: string
          responsavel_nome?: string
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "responsavel_pedidos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "responsavel_pedidos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "responsavel_pedidos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ronda_arkefit_itens: {
        Row: {
          aluno_id: string | null
          contato_id: string | null
          created_at: string
          data: string
          fase: string
          feito_em: string | null
          feito_por: string | null
          id: string
          lead_id: string | null
          motivo: string
          nome: string
          organization_id: string | null
          responsavel_id: string | null
          telefone: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          contato_id?: string | null
          created_at?: string
          data: string
          fase: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          lead_id?: string | null
          motivo: string
          nome: string
          organization_id?: string | null
          responsavel_id?: string | null
          telefone?: string | null
        }
        Update: {
          aluno_id?: string | null
          contato_id?: string | null
          created_at?: string
          data?: string
          fase?: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          lead_id?: string | null
          motivo?: string
          nome?: string
          organization_id?: string | null
          responsavel_id?: string | null
          telefone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ronda_arkefit_itens_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_arkefit_itens_contato_fk"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "contatos_comerciais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_arkefit_itens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads_comerciais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_arkefit_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "ronda_arkefit_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ronda_arkefit_scripts: {
        Row: {
          fase: string
          frente: string | null
          id: string
          texto: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          fase: string
          frente?: string | null
          id?: string
          texto: string
          updated_at?: string
        }
        Update: {
          fase?: string
          frente?: string | null
          id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: []
      }
      ronda_contatos: {
        Row: {
          agendado_para: string | null
          aluno_id: string | null
          canal: string
          comentario: string
          created_at: string
          criado_por: string
          id: string
          item_id: string | null
          lead_id: string | null
          objecao: string | null
          organization_id: string
          resultado: string
        }
        ComputedFields: never
        Insert: {
          agendado_para?: string | null
          aluno_id?: string | null
          canal: string
          comentario: string
          created_at?: string
          criado_por: string
          id?: string
          item_id?: string | null
          lead_id?: string | null
          objecao?: string | null
          organization_id: string
          resultado: string
        }
        Update: {
          agendado_para?: string | null
          aluno_id?: string | null
          canal?: string
          comentario?: string
          created_at?: string
          criado_por?: string
          id?: string
          item_id?: string | null
          lead_id?: string | null
          objecao?: string | null
          organization_id?: string
          resultado?: string
        }
        Relationships: [
          {
            foreignKeyName: "ronda_contatos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_contatos_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "ronda_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_contatos_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_contatos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "ronda_contatos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ronda_itens: {
        Row: {
          aluno_id: string | null
          contato_id: string | null
          created_at: string
          data: string
          fase: string
          feito_em: string | null
          feito_por: string | null
          id: string
          lead_id: string | null
          motivo: string
          organization_id: string
          responsavel_id: string | null
          tarefa_id: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          contato_id?: string | null
          created_at?: string
          data: string
          fase: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          lead_id?: string | null
          motivo: string
          organization_id: string
          responsavel_id?: string | null
          tarefa_id?: string | null
        }
        Update: {
          aluno_id?: string | null
          contato_id?: string | null
          created_at?: string
          data?: string
          fase?: string
          feito_em?: string | null
          feito_por?: string | null
          id?: string
          lead_id?: string | null
          motivo?: string
          organization_id?: string
          responsavel_id?: string | null
          tarefa_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ronda_itens_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_itens_contato_fk"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "ronda_contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_itens_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "ronda_itens_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ronda_itens_tarefa_id_fkey"
            columns: ["tarefa_id"]
            isOneToOne: false
            referencedRelation: "tarefas"
            referencedColumns: ["id"]
          },
        ]
      }
      ronda_scripts: {
        Row: {
          fase: string
          id: string
          organization_id: string | null
          texto: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          fase: string
          id?: string
          organization_id?: string | null
          texto: string
          updated_at?: string
        }
        Update: {
          fase?: string
          id?: string
          organization_id?: string | null
          texto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ronda_scripts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "ronda_scripts_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      score_metodo_semanal: {
        Row: {
          acompanhamento: number
          aluno_id: string
          calculado_em: string
          constancia: number
          habitos: number
          id: string
          organization_id: string
          score: number
          semana: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          acompanhamento: number
          aluno_id: string
          calculado_em?: string
          constancia: number
          habitos: number
          id?: string
          organization_id: string
          score: number
          semana: string
          versao: number
        }
        Update: {
          acompanhamento?: number
          aluno_id?: string
          calculado_em?: string
          constancia?: number
          habitos?: number
          id?: string
          organization_id?: string
          score?: number
          semana?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "score_metodo_semanal_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_metodo_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "score_metodo_semanal_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sentinela_anamnese: {
        Row: {
          aluno_id: string
          created_at: string
          exige_atencao: boolean
          fornecedor: string | null
          hash_anamnese: string
          id: string
          organization_id: string
          resumo: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          exige_atencao?: boolean
          fornecedor?: string | null
          hash_anamnese: string
          id?: string
          organization_id: string
          resumo: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          exige_atencao?: boolean
          fornecedor?: string | null
          hash_anamnese?: string
          id?: string
          organization_id?: string
          resumo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sentinela_anamnese_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sentinela_anamnese_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "sentinela_anamnese_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sentinela_sugestoes: {
        Row: {
          aluno_id: string
          created_at: string
          desfecho: string | null
          fornecedor: string | null
          id: string
          mentor_id: string | null
          organization_id: string
          respondido_em: string | null
          sugestao: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          desfecho?: string | null
          fornecedor?: string | null
          id?: string
          mentor_id?: string | null
          organization_id: string
          respondido_em?: string | null
          sugestao: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          desfecho?: string | null
          fornecedor?: string | null
          id?: string
          mentor_id?: string | null
          organization_id?: string
          respondido_em?: string | null
          sugestao?: string
        }
        Relationships: [
          {
            foreignKeyName: "sentinela_sugestoes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sentinela_sugestoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "sentinela_sugestoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      sessoes_simuladas: {
        Row: {
          alvo_user_id: string
          ator_user_id: string
          criada_em: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          alvo_user_id: string
          ator_user_id: string
          criada_em?: string
          session_id: string
        }
        Update: {
          alvo_user_id?: string
          ator_user_id?: string
          criada_em?: string
          session_id?: string
        }
        Relationships: []
      }
      sla_config: {
        Row: {
          descricao: string | null
          prazo_horas: number
          prioridade: Database["public"]["Enums"]["tarefa_prioridade"]
          tipo: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          descricao?: string | null
          prazo_horas: number
          prioridade: Database["public"]["Enums"]["tarefa_prioridade"]
          tipo: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at?: string
        }
        Update: {
          descricao?: string | null
          prazo_horas?: number
          prioridade?: Database["public"]["Enums"]["tarefa_prioridade"]
          tipo?: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at?: string
        }
        Relationships: []
      }
      staff_comissoes_config: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          organization_id: string
          papel: Database["public"]["Enums"]["app_role"]
          percentual: number | null
          tipo_evento: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at: string
          valor_fixo: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id: string
          papel: Database["public"]["Enums"]["app_role"]
          percentual?: number | null
          tipo_evento: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at?: string
          valor_fixo?: number | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id?: string
          papel?: Database["public"]["Enums"]["app_role"]
          percentual?: number | null
          tipo_evento?: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at?: string
          valor_fixo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_comissoes_config_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "staff_comissoes_config_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_comissoes_lancamentos: {
        Row: {
          aluno_id: string | null
          competencia: string
          created_at: string
          id: string
          organization_id: string
          origem_evento: string
          status: Database["public"]["Enums"]["comissao_status"]
          tipo_evento: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at: string
          user_id: string
          valor_base: number
          valor_comissao: number
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          competencia: string
          created_at?: string
          id?: string
          organization_id: string
          origem_evento: string
          status?: Database["public"]["Enums"]["comissao_status"]
          tipo_evento: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at?: string
          user_id: string
          valor_base: number
          valor_comissao: number
        }
        Update: {
          aluno_id?: string | null
          competencia?: string
          created_at?: string
          id?: string
          organization_id?: string
          origem_evento?: string
          status?: Database["public"]["Enums"]["comissao_status"]
          tipo_evento?: Database["public"]["Enums"]["comissao_tipo_evento"]
          updated_at?: string
          user_id?: string
          valor_base?: number
          valor_comissao?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_comissoes_lancamentos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_comissoes_lancamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "staff_comissoes_lancamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_folha: {
        Row: {
          ativo: boolean
          created_at: string
          id: string
          organization_id: string
          tipo: Database["public"]["Enums"]["folha_tipo"]
          updated_at: string
          user_id: string
          valor_base: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id: string
          tipo: Database["public"]["Enums"]["folha_tipo"]
          updated_at?: string
          user_id: string
          valor_base?: number | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          id?: string
          organization_id?: string
          tipo?: Database["public"]["Enums"]["folha_tipo"]
          updated_at?: string
          user_id?: string
          valor_base?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_folha_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "staff_folha_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_folha_pagamentos: {
        Row: {
          competencia: string
          created_at: string
          data_pagamento: string | null
          id: string
          observacao: string | null
          organization_id: string
          status: Database["public"]["Enums"]["folha_pagamento_status"]
          updated_at: string
          user_id: string
          valor_base: number
          valor_comissoes: number
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          competencia: string
          created_at?: string
          data_pagamento?: string | null
          id?: string
          observacao?: string | null
          organization_id: string
          status?: Database["public"]["Enums"]["folha_pagamento_status"]
          updated_at?: string
          user_id: string
          valor_base?: number
          valor_comissoes?: number
          valor_total?: number
        }
        Update: {
          competencia?: string
          created_at?: string
          data_pagamento?: string | null
          id?: string
          observacao?: string | null
          organization_id?: string
          status?: Database["public"]["Enums"]["folha_pagamento_status"]
          updated_at?: string
          user_id?: string
          valor_base?: number
          valor_comissoes?: number
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_folha_pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "staff_folha_pagamentos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_horarios: {
        Row: {
          created_at: string
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id: string
          organization_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dia_semana: number
          hora_fim: string
          hora_inicio: string
          id?: string
          organization_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          dia_semana?: number
          hora_fim?: string
          hora_inicio?: string
          id?: string
          organization_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_horarios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "staff_horarios_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tarefas: {
        Row: {
          acao: string | null
          aluno_id: string | null
          aviso_automatico_em: string | null
          concluida_em: string | null
          created_at: string
          data_agendada: string | null
          desfecho_acao: string | null
          dono: string
          escalada_em: string | null
          id: string
          motivo: string
          organization_id: string
          origem_evento: string
          prioridade: Database["public"]["Enums"]["tarefa_prioridade"]
          proxima_checagem: string | null
          responsavel_id: string | null
          sla_prazo: string
          status: Database["public"]["Enums"]["tarefa_status"]
          tipo: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acao?: string | null
          aluno_id?: string | null
          aviso_automatico_em?: string | null
          concluida_em?: string | null
          created_at?: string
          data_agendada?: string | null
          desfecho_acao?: string | null
          dono?: string
          escalada_em?: string | null
          id?: string
          motivo: string
          organization_id: string
          origem_evento: string
          prioridade?: Database["public"]["Enums"]["tarefa_prioridade"]
          proxima_checagem?: string | null
          responsavel_id?: string | null
          sla_prazo: string
          status?: Database["public"]["Enums"]["tarefa_status"]
          tipo?: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at?: string
        }
        Update: {
          acao?: string | null
          aluno_id?: string | null
          aviso_automatico_em?: string | null
          concluida_em?: string | null
          created_at?: string
          data_agendada?: string | null
          desfecho_acao?: string | null
          dono?: string
          escalada_em?: string | null
          id?: string
          motivo?: string
          organization_id?: string
          origem_evento?: string
          prioridade?: Database["public"]["Enums"]["tarefa_prioridade"]
          proxima_checagem?: string | null
          responsavel_id?: string | null
          sla_prazo?: string
          status?: Database["public"]["Enums"]["tarefa_status"]
          tipo?: Database["public"]["Enums"]["tarefa_tipo"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tarefas_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tarefas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "tarefas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      taxas_implantacao: {
        Row: {
          asaas_installment_id: string | null
          created_at: string
          criada_por: string | null
          id: string
          organization_id: string
          parcelas: number
          primeiro_vencimento: string
          reservada_ate: string | null
          status: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          asaas_installment_id?: string | null
          created_at?: string
          criada_por?: string | null
          id?: string
          organization_id: string
          parcelas: number
          primeiro_vencimento: string
          reservada_ate?: string | null
          status?: string
          valor_total: number
        }
        Update: {
          asaas_installment_id?: string | null
          created_at?: string
          criada_por?: string | null
          id?: string
          organization_id?: string
          parcelas?: number
          primeiro_vencimento?: string
          reservada_ate?: string | null
          status?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "taxas_implantacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "taxas_implantacao_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      tentativas_login_falhas: {
        Row: {
          em: string
          email_hash: string | null
          id: string
          ip_hash: string | null
          motivo: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          em?: string
          email_hash?: string | null
          id?: string
          ip_hash?: string | null
          motivo: string
          user_id?: string | null
        }
        Update: {
          em?: string
          email_hash?: string | null
          id?: string
          ip_hash?: string | null
          motivo?: string
          user_id?: string | null
        }
        Relationships: []
      }
      treino_aprovacoes: {
        Row: {
          aluno_id: string
          decidido_em: string | null
          decidido_por: string | null
          id: string
          itens: NonNullable<Json>
          motivo: string | null
          mudanca: number
          organization_id: string
          pedido_em: string
          pedido_por: string
          status: string
          titulo: string
          treino_id: string | null
          validade_fim: string | null
          validade_inicio: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          itens: NonNullable<Json>
          motivo?: string | null
          mudanca: number
          organization_id: string
          pedido_em?: string
          pedido_por: string
          status?: string
          titulo: string
          treino_id?: string | null
          validade_fim?: string | null
          validade_inicio?: string
        }
        Update: {
          aluno_id?: string
          decidido_em?: string | null
          decidido_por?: string | null
          id?: string
          itens?: NonNullable<Json>
          motivo?: string | null
          mudanca?: number
          organization_id?: string
          pedido_em?: string
          pedido_por?: string
          status?: string
          titulo?: string
          treino_id?: string | null
          validade_fim?: string | null
          validade_inicio?: string
        }
        Relationships: [
          {
            foreignKeyName: "treino_aprovacoes_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treino_aprovacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "treino_aprovacoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treino_aprovacoes_treino_id_fkey"
            columns: ["treino_id"]
            isOneToOne: false
            referencedRelation: "treinos"
            referencedColumns: ["id"]
          },
        ]
      }
      treino_calendario: {
        Row: {
          aluno_id: string
          created_at: string
          data: string
          detalhes: string | null
          distancia_km: number | null
          duracao_min: number | null
          id: string
          intensidade: string
          observacoes: string | null
          organization_id: string
          tipos: string[]
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          data: string
          detalhes?: string | null
          distancia_km?: number | null
          duracao_min?: number | null
          id?: string
          intensidade?: string
          observacoes?: string | null
          organization_id: string
          tipos?: string[]
        }
        Update: {
          aluno_id?: string
          created_at?: string
          data?: string
          detalhes?: string | null
          distancia_km?: number | null
          duracao_min?: number | null
          id?: string
          intensidade?: string
          observacoes?: string | null
          organization_id?: string
          tipos?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "treino_calendario_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treino_calendario_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "treino_calendario_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      treinos: {
        Row: {
          aluno_id: string
          created_at: string
          dono: string
          id: string
          modelo_id: string | null
          organization_id: string
          prescritor_registro: string | null
          publicado_por: string | null
          snapshot_conteudo: NonNullable<Json>
          status: string
          titulo: string
          updated_at: string
          validade_fim: string | null
          validade_inicio: string | null
          versao_id: string
        }
        ComputedFields: never
        Insert: {
          aluno_id: string
          created_at?: string
          dono?: string
          id?: string
          modelo_id?: string | null
          organization_id: string
          prescritor_registro?: string | null
          publicado_por?: string | null
          snapshot_conteudo?: NonNullable<Json>
          status?: string
          titulo: string
          updated_at?: string
          validade_fim?: string | null
          validade_inicio?: string | null
          versao_id?: string
        }
        Update: {
          aluno_id?: string
          created_at?: string
          dono?: string
          id?: string
          modelo_id?: string | null
          organization_id?: string
          prescritor_registro?: string | null
          publicado_por?: string | null
          snapshot_conteudo?: NonNullable<Json>
          status?: string
          titulo?: string
          updated_at?: string
          validade_fim?: string | null
          validade_inicio?: string | null
          versao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "treinos_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treinos_modelo_id_fkey"
            columns: ["modelo_id"]
            isOneToOne: false
            referencedRelation: "modelos_treino"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treinos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "treinos_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      turmas: {
        Row: {
          ativa: boolean
          capacidade_maxima: number
          created_at: string
          dias_semana: number[]
          horario_fim: string
          horario_inicio: string
          id: string
          nome: string
          organization_id: string
          profissional_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          capacidade_maxima: number
          created_at?: string
          dias_semana?: number[]
          horario_fim: string
          horario_inicio: string
          id?: string
          nome: string
          organization_id: string
          profissional_id?: string | null
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          capacidade_maxima?: number
          created_at?: string
          dias_semana?: number[]
          horario_fim?: string
          horario_inicio?: string
          id?: string
          nome?: string
          organization_id?: string
          profissional_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "turmas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "turmas_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendas_loja: {
        Row: {
          aluno_id: string | null
          cancelada_em: string | null
          cobranca_avulsa_id: string | null
          created_at: string
          forma_pagamento: string
          id: string
          organization_id: string
          produto_id: string
          quantidade: number
          status: string
          valor_total: number
          valor_unitario: number
          vendido_por: string | null
        }
        ComputedFields: never
        Insert: {
          aluno_id?: string | null
          cancelada_em?: string | null
          cobranca_avulsa_id?: string | null
          created_at?: string
          forma_pagamento: string
          id?: string
          organization_id: string
          produto_id: string
          quantidade: number
          status: string
          valor_total: number
          valor_unitario: number
          vendido_por?: string | null
        }
        Update: {
          aluno_id?: string | null
          cancelada_em?: string | null
          cobranca_avulsa_id?: string | null
          created_at?: string
          forma_pagamento?: string
          id?: string
          organization_id?: string
          produto_id?: string
          quantidade?: number
          status?: string
          valor_total?: number
          valor_unitario?: number
          vendido_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendas_loja_aluno_id_fkey"
            columns: ["aluno_id"]
            isOneToOne: false
            referencedRelation: "alunos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_loja_cobranca_avulsa_id_fkey"
            columns: ["cobranca_avulsa_id"]
            isOneToOne: false
            referencedRelation: "cobrancas_avulsas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_loja_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "vendas_loja_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_loja_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos_loja"
            referencedColumns: ["id"]
          },
        ]
      }
      vigia_acoes: {
        Row: {
          alvo: string | null
          alvo_nome: string | null
          analise_id: number | null
          comando_id: string | null
          criada_em: string
          decidido_por: string | null
          detalhe: string | null
          ferramenta: string
          forma: string
          id: number
          indice: number | null
          ocorrencia_id: number | null
          organization_id: string | null
          origem: string
          resultado: string
        }
        ComputedFields: never
        Insert: {
          alvo?: string | null
          alvo_nome?: string | null
          analise_id?: number | null
          comando_id?: string | null
          criada_em?: string
          decidido_por?: string | null
          detalhe?: string | null
          ferramenta: string
          forma: string
          id?: never
          indice?: number | null
          ocorrencia_id?: number | null
          organization_id?: string | null
          origem: string
          resultado: string
        }
        Update: {
          alvo?: string | null
          alvo_nome?: string | null
          analise_id?: number | null
          comando_id?: string | null
          criada_em?: string
          decidido_por?: string | null
          detalhe?: string | null
          ferramenta?: string
          forma?: string
          id?: never
          indice?: number | null
          ocorrencia_id?: number | null
          organization_id?: string | null
          origem?: string
          resultado?: string
        }
        Relationships: [
          {
            foreignKeyName: "vigia_acoes_analise_id_fkey"
            columns: ["analise_id"]
            isOneToOne: false
            referencedRelation: "vigia_analises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vigia_acoes_comando_id_fkey"
            columns: ["comando_id"]
            isOneToOne: false
            referencedRelation: "gateway_comandos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vigia_acoes_ocorrencia_id_fkey"
            columns: ["ocorrencia_id"]
            isOneToOne: false
            referencedRelation: "vigia_ocorrencias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vigia_acoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "vigia_acoes_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      vigia_analises: {
        Row: {
          acoes: NonNullable<Json>
          anomalias_relacionadas: NonNullable<Json>
          assinatura: string
          causa_provavel: string | null
          confianca: number | null
          criada_em: string
          diagnostico: string | null
          gravidade: string | null
          id: number
          latencia_ms: number | null
          mapa: NonNullable<Json>
          modelo: string | null
          motivo: string | null
          quadro: NonNullable<Json>
          status: string
          tokens_entrada: number | null
          tokens_saida: number | null
        }
        ComputedFields: never
        Insert: {
          acoes?: NonNullable<Json>
          anomalias_relacionadas?: NonNullable<Json>
          assinatura: string
          causa_provavel?: string | null
          confianca?: number | null
          criada_em?: string
          diagnostico?: string | null
          gravidade?: string | null
          id?: never
          latencia_ms?: number | null
          mapa?: NonNullable<Json>
          modelo?: string | null
          motivo?: string | null
          quadro: NonNullable<Json>
          status: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Update: {
          acoes?: NonNullable<Json>
          anomalias_relacionadas?: NonNullable<Json>
          assinatura?: string
          causa_provavel?: string | null
          confianca?: number | null
          criada_em?: string
          diagnostico?: string | null
          gravidade?: string | null
          id?: never
          latencia_ms?: number | null
          mapa?: NonNullable<Json>
          modelo?: string | null
          motivo?: string | null
          quadro?: NonNullable<Json>
          status?: string
          tokens_entrada?: number | null
          tokens_saida?: number | null
        }
        Relationships: []
      }
      vigia_ocorrencias: {
        Row: {
          aberta_em: string
          acao_prevista_em: string | null
          alvo: string
          avisada_em: string | null
          contexto: NonNullable<Json>
          decidida_em: string | null
          decidida_por: string | null
          decisao: string | null
          decisao_motivo: string | null
          descricao: string
          escalaria_em: string | null
          fechada_em: string | null
          freio_em: string | null
          id: number
          modo: string
          organization_id: string | null
          regra: string
          tentativas_previstas: number
          ultima_tentativa_em: string | null
          vista_em: string
        }
        ComputedFields: never
        Insert: {
          aberta_em?: string
          acao_prevista_em?: string | null
          alvo: string
          avisada_em?: string | null
          contexto?: NonNullable<Json>
          decidida_em?: string | null
          decidida_por?: string | null
          decisao?: string | null
          decisao_motivo?: string | null
          descricao: string
          escalaria_em?: string | null
          fechada_em?: string | null
          freio_em?: string | null
          id?: never
          modo?: string
          organization_id?: string | null
          regra: string
          tentativas_previstas?: number
          ultima_tentativa_em?: string | null
          vista_em?: string
        }
        Update: {
          aberta_em?: string
          acao_prevista_em?: string | null
          alvo?: string
          avisada_em?: string | null
          contexto?: NonNullable<Json>
          decidida_em?: string | null
          decidida_por?: string | null
          decisao?: string | null
          decisao_motivo?: string | null
          descricao?: string
          escalaria_em?: string | null
          fechada_em?: string | null
          freio_em?: string | null
          id?: never
          modo?: string
          organization_id?: string | null
          regra?: string
          tentativas_previstas?: number
          ultima_tentativa_em?: string | null
          vista_em?: string
        }
        Relationships: [
          {
            foreignKeyName: "vigia_ocorrencias_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "org_churn_metrics"
            referencedColumns: ["organization_id"]
          },
          {
            foreignKeyName: "vigia_ocorrencias_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vigia_ocorrencias_regra_fkey"
            columns: ["regra"]
            isOneToOne: false
            referencedRelation: "vigia_regras"
            referencedColumns: ["codigo"]
          },
        ]
      }
      vigia_regras: {
        Row: {
          acao: string
          codigo: string
          espera_minutos: number
          ferramenta: string | null
          freio_alvos: number | null
          max_tentativas: number
          modo: string
          nivel: number
          retentativa_minutos: number | null
          sombra_desde: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          codigo: string
          espera_minutos: number
          ferramenta?: string | null
          freio_alvos?: number | null
          max_tentativas?: number
          modo?: string
          nivel: number
          retentativa_minutos?: number | null
          sombra_desde?: string
          titulo: string
        }
        Update: {
          acao?: string
          codigo?: string
          espera_minutos?: number
          ferramenta?: string | null
          freio_alvos?: number | null
          max_tentativas?: number
          modo?: string
          nivel?: number
          retentativa_minutos?: number | null
          sombra_desde?: string
          titulo?: string
        }
        Relationships: []
      }
      vigia_varreduras_dia: {
        Row: {
          dia: string
          varreduras: number
        }
        ComputedFields: never
        Insert: {
          dia: string
          varreduras?: number
        }
        Update: {
          dia?: string
          varreduras?: number
        }
        Relationships: []
      }
    }
    Views: {
      org_churn_metrics: {
        Row: {
          alunos_fase_apex: number | null
          alunos_fase_base: number | null
          alunos_fase_legado: number | null
          alunos_fase_mapa: number | null
          alunos_fase_rota: number | null
          alunos_total: number | null
          assinaturas_ativas: number | null
          cancelamentos_mes_atual: number | null
          constancia_pct_7d: number | null
          mrr_academia: number | null
          mrr_arke: number | null
          mrr_total: number | null
          organization_id: string | null
          organization_nome: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      razao_extrato_academia: {
        Row: {
          organization_id: string | null
          saldo_centavos: number | null
          situacao: string | null
          tipo: string | null
          ultima_conciliacao: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      razao_saldos: {
        Row: {
          conta_id: string | null
          natureza: string | null
          organizacao: string | null
          organization_id: string | null
          provedor: string | null
          recurso: string | null
          saldo_centavos: number | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      abrir_chamado_da_consulta: {
        Args: { _consulta_id: string; _qualquer_data?: boolean }
        Returns: undefined
      }
      abrir_chamado_implantacao: {
        Args: { _etapa: string; _motivo: string; _organization_id: string }
        Returns: string
      }
      abrir_chamados_da_agenda: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      abrir_chamados_preconsulta_d1: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      abrir_chamados_revisao_plano: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      abrir_tarefa_avulsa_atrasada: {
        Args: { _cobranca_id: string }
        Returns: undefined
      }
      abrir_tarefa_cartao_recusado: {
        Args: { _aluno_assinatura_id: string; _asaas_payment_id: string }
        Returns: undefined
      }
      abrir_tarefa_cartao_recusado_mensalidade: {
        Args: { _asaas_payment_id: string; _matricula_id: string }
        Returns: undefined
      }
      abrir_tarefa_mensalidade_atrasada: {
        Args: { _mensalidade_id: string }
        Returns: undefined
      }
      abrir_tarefa_remocao_equipamento: {
        Args: {
          _aluno_id: string
          _identificador: string
          _motivo: string
          _org: string
          _origem: string
        }
        Returns: undefined
      }
      academia_tem_catraca: { Args: { _org: string }; Returns: boolean }
      academia_tem_coordenador: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      academia_tem_nutricionista: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      aceite_responsavel_vigente: {
        Args: { _aluno_id: string; _proposito: string }
        Returns: boolean
      }
      acesso_arkefit: { Args: { _area: string }; Returns: boolean }
      acionar_agente_comercial: {
        Args: { _lead_id: string }
        Returns: undefined
      }
      aderir_metodo_pela_arkefit: {
        Args: {
          _cpf: string
          _lead_comercial_id?: string
          _nivel: Database["public"]["Enums"]["nivel_atacado"]
          _organization_id: string
        }
        Returns: string
      }
      adiar_pesquisa_satisfacao: {
        Args: { _aluno_id: string }
        Returns: undefined
      }
      agendar_remocao_equipamento: {
        Args: {
          _aluno_id: string
          _identificador: string
          _motivo: string
          _org: string
          _tinha_biometria: boolean
        }
        Returns: number
      }
      alerta_do_checkin_semanal: {
        Args: {
          _dor: boolean
          _precisa_ajuda: boolean
          _sono: number
          _sono_anterior: number
        }
        Returns: boolean
      }
      aluno_ativo_em: {
        Args: { _aluno_id: string; _janela?: number; _referencia: string }
        Returns: boolean
      }
      aluno_autorizou_fotos_postural: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      aluno_barrado_na_catraca: { Args: { _aluno_id: string }; Returns: string }
      aluno_ciclo_estourado: {
        Args: { _aluno_id: string; _dias?: number; _minimo_pct?: number }
        Returns: boolean
      }
      aluno_como_nasceu: { Args: { _aluno_id: string }; Returns: boolean }
      aluno_consentiu_biometria: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      aluno_consentiu_ia: {
        Args: { _aluno_id: string; _proposito: string }
        Returns: boolean
      }
      aluno_consentiu_rosto: { Args: { _aluno_id: string }; Returns: boolean }
      aluno_constancia: {
        Args: { _aluno_id: string; _semanas?: number }
        Returns: number
      }
      aluno_dias_inativo: { Args: { _aluno_id: string }; Returns: number }
      aluno_elegivel_catraca: {
        Args: { _anonimizado_em: string; _cpf: string; _identificador: string }
        Returns: boolean
      }
      aluno_fase_desde: { Args: { _aluno_id: string }; Returns: string }
      aluno_inadimplente_b2c: { Args: { _aluno_id: string }; Returns: boolean }
      aluno_mensalidade_vencida: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      aluno_no_metodo: { Args: { _aluno_id: string }; Returns: boolean }
      aluno_pode_enviar_foto_rosto: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      aluno_possui_agendamento_ativo_agora: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      alunos_catraca: {
        Args: { _desde?: string; _organization_id: string }
        Returns: {
          aluno_id: string
          cpf: string
          identificador_catraca: string
          inadimplente: boolean
          nome: string
          remover: boolean
        }[]
      }
      alunos_catraca_hash: {
        Args: { _organization_id: string }
        Returns: string
      }
      alunos_para_anonimizar_no_asaas: {
        Args: { _depois_de: string; _encerramento_id: string; _limite?: number }
        Returns: {
          aluno_id: string
          cpf: string
          outras_matriculas: string[]
          outros_vinculos: boolean
          user_id: string
        }[]
      }
      alunos_para_aviso_preconsulta: {
        Args: Record<PropertyKey, never>
        Returns: {
          aluno_id: string
          consulta_id: string
          email: string
          marcada_para: string
          nome: string
          tipo: string
          user_id: string
        }[]
      }
      alunos_para_avisos_de_retencao: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          aluno_id: string
          atestado_validade: string
          avisos: Json
          convite_permitido: boolean
          email: string
          ficticia: boolean
          lembretes_de_treino: boolean
          matriculado_em: string
          nome: string
          parado_desde: string
          primeiro_acesso: boolean
          tem_push: boolean
          user_id: string
        }[]
      }
      anamnese_para_auditoria: { Args: { _aluno_id: string }; Returns: string }
      anonimizar_dados_do_aluno: {
        Args: { _aluno_id: string; _ator: string }
        Returns: Json
      }
      apagar_matriculas_publicas_nao_confirmadas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      aplicar_repasse_referencia: {
        Args: { _organization_id: string }
        Returns: Json
      }
      arke_trial_dias: { Args: Record<PropertyKey, never>; Returns: number }
      asaas_subcontas_baas_ligadas: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      assinar_contrato_matricula: {
        Args: {
          _aluno_id: string
          _contrato_id: string
          _nome: string
          _user_agent?: string
        }
        Returns: string
      }
      assistente_contexto: {
        Args: {
          _aluno?: string
          _intencoes?: string[]
          _organization_id: string
        }
        Returns: Json
      }
      atende_saude: { Args: { _organization_id: string }; Returns: boolean }
      ativar_gestao_pendente: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      atribuir_mentor_aluno: {
        Args: { _aluno_id: string; _mentor_id: string }
        Returns: undefined
      }
      atualizar_cadastro_organizacao: {
        Args: {
          _cnpj_cpf: string
          _nome: string
          _organization_id: string
          _telefone: string
          _tipo: Database["public"]["Enums"]["organization_tipo"]
        }
        Returns: undefined
      }
      atualizar_endereco_aluno: {
        Args: {
          _aluno_id: string
          _bairro: string
          _cep: string
          _cidade: string
          _complemento: string
          _logradouro: string
          _numero: string
          _uf: string
        }
        Returns: undefined
      }
      atualizar_meta_agua_aluno: {
        Args: { _meta_ml: number }
        Returns: undefined
      }
      atualizar_meta_semanal_aluno: {
        Args: { _dias: number }
        Returns: undefined
      }
      atualizar_profissional_autonomo: {
        Args: {
          _especialidade: Database["public"]["Enums"]["app_role"]
          _nome: string
          _organization_id: string
          _responsavel_nome?: string
          _responsavel_telefone?: string
        }
        Returns: undefined
      }
      atualizar_repasse_por_transferencia: {
        Args: { _evento: string; _motivo?: string; _transfer_id: string }
        Returns: string
      }
      avaliar_atendimento: {
        Args: { _chamado_id: string; _comentario?: string; _nota: number }
        Returns: undefined
      }
      avaliar_capacidade: {
        Args: Record<PropertyKey, never>
        Returns: {
          detalhe: string
          limite_mb: number
          nome: string
          percentual: number
          situacao: string
          usado_mb: number
        }[]
      }
      avaliar_catracas: {
        Args: Record<PropertyKey, never>
        Returns: {
          catraca_id: string
          detalhe: string
          nome: string
          organization_id: string
          sem_sinal_desde: string
          situacao: string
        }[]
      }
      avaliar_rotinas: {
        Args: Record<PropertyKey, never>
        Returns: {
          agendamento: string
          ativa: boolean
          execucoes_7d: number
          falhas_7d: number
          intervalo_esperado: string
          nome: string
          situacao: string
          ultima_execucao: string
          ultimo_erro: string
        }[]
      }
      avancar_fase_automatico: {
        Args: { _aluno_id: string }
        Returns: Database["public"]["Enums"]["fase_jornada"]
      }
      avisar_encerramento_organizacao: {
        Args: {
          _imediato?: boolean
          _iniciativa: string
          _motivo: string
          _organization_id: string
        }
        Returns: string
      }
      avisar_mentor_do_aluno: {
        Args: { _aluno: string; _org: string; _ref: string; _tipo: string }
        Returns: undefined
      }
      briefing_semanal_organizacao: {
        Args: { _organization_id: string }
        Returns: {
          alunos_ativos: number
          alunos_ativos_mes_passado: number
          chamados_para_a_academia: number
          em_risco: number
          gestor_email: string
          gestor_nome: string
          gestor_user_id: string
          novos_na_semana: number
          organizacao_nome: string
          resgates_do_mentor: number
          retencao_pct: number
          variacao_pct: number
        }[]
      }
      buscar_aluno_primeiro_acesso: {
        Args: { _contato: string; _organization_id: string }
        Returns: string
      }
      buscar_user_id_por_email: { Args: { _email: string }; Returns: string }
      cadencia_do_nivel: {
        Args: { _plano: string }
        Returns: {
          ajuste_semanas_max: number
          ajuste_semanas_min: number
          capacidade_max: number
          capacidade_min: number
          chat_horas: number
          consulta_dias_max: number
          consulta_dias_min: number
          peso_equivalente: number
        }[]
      }
      calcular_pontuacoes_engajamento_mes: {
        Args: { _org_id: string }
        Returns: {
          adesao_dieta_media: number
          aluno_id: string
          checkins_registrados: number
          dias_meta_agua_batida: number
          pontuacao: number
          treinos_concluidos: number
        }[]
      }
      calcular_score_metodo: {
        Args: { _aluno_id: string; _ref: string }
        Returns: {
          acompanhamento: number
          constancia: number
          habitos: number
          score: number
          versao: number
        }[]
      }
      calibracao_composicao_corporal: {
        Args: Record<PropertyKey, never>
        Returns: {
          com_bio: number
          com_cintura: number
          com_pescoco: number
          com_quadril: number
          conferencias: number
          erro_cintura_cm: number
          erro_gordura_pct: number
          erro_pescoco_cm: number
          erro_quadril_cm: number
          versao_regra: string
        }[]
      }
      calibracao_leitor_postural: {
        Args: Record<PropertyKey, never>
        Returns: {
          chave: string
          comentarios: string[]
          concordancia: number
          concordo: number
          conferidas: number
          leituras: number
          versao_regra: string
        }[]
      }
      campos_cadastro_equipe_do_socio: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      campos_cadastro_equipe_pessoais: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      cancelar_venda_loja: { Args: { _venda_id: string }; Returns: undefined }
      capturar_snapshot_mrr: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      catracas_a_avisar: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          catraca: string
          catraca_id: string
          destinatario: string
          detalhe: string
          organization_id: string
          referencia: string
          sem_sinal_desde: string
          situacao: string
          tipo: string
        }[]
      }
      catracas_para_alertar: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          catraca: string
          catraca_id: string
          detalhe: string
          organization_id: string
          sem_sinal_desde: string
          situacao: string
          tipo: string
        }[]
      }
      checkin_parceiro_externo: {
        Args: {
          _catraca_id: string
          _nome_visitante?: string
          _parceiro: string
        }
        Returns: Json
      }
      cobranca_recuperada_no_mes: {
        Args: { _fim: string; _inicio: string; _organization_id: string }
        Returns: {
          quantidade: number
          valor: number
        }[]
      }
      cobrancas_esperando_aviso: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          tabela: string
        }[]
      }
      codigo_checkin: {
        Args: { _janela: number; _organization_id: string }
        Returns: string
      }
      codigo_checkin_atual: {
        Args: { _organization_id: string }
        Returns: {
          codigo: string
          segundos_restantes: number
        }[]
      }
      comissao_parceira: {
        Args: { _ativa: boolean; _percentual: number; _valor: number }
        Returns: number
      }
      concluir_chamado_implantacao: {
        Args: {
          _acao: string
          _chamado_id: string
          _desfecho: string
          _proxima_checagem?: string
        }
        Returns: undefined
      }
      concluir_chamado_suporte: {
        Args: {
          _acao: string
          _desfecho: string
          _id: string
          _proxima_checagem?: string
        }
        Returns: undefined
      }
      concluir_comando_gateway: {
        Args: {
          _catraca_id: string
          _comando_id: string
          _erro: string
          _resultado: Json
          _sucesso: boolean
        }
        Returns: undefined
      }
      concluir_mensagem_agente_comercial: {
        Args: {
          _assunto?: string
          _categoria?: string
          _corpo?: string
          _endereco_invalido?: boolean
          _enviada: boolean
          _id: string
          _origem_texto?: string
          _resend_id?: string
        }
        Returns: undefined
      }
      concluir_mensagem_implantacao: {
        Args: {
          _agora?: string
          _chave: string
          _destinatarios: number
          _erro: string
          _ok: boolean
          _organization_id: string
          _resend_id: string
          _tipo: string
        }
        Returns: undefined
      }
      concluir_onboarding_organizacao: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      concluir_tentativa_matricula: {
        Args: { _id: number; _organization_id: string }
        Returns: undefined
      }
      concluir_termino_organizacao: {
        Args: { _cobrancas_canceladas: number; _encerramento_id: string }
        Returns: number
      }
      conferir_contas_financeiras: {
        Args: Record<PropertyKey, never>
        Returns: {
          alvo: string
          contexto: Json
          descricao: string
          organization_id: string
        }[]
      }
      conferir_remocoes_encerramento: {
        Args: { _encerramento_id: string }
        Returns: undefined
      }
      conferir_remocoes_encerramentos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      conferir_token_alerta_rotinas: {
        Args: { _token: string }
        Returns: boolean
      }
      conferir_token_briefing: { Args: { _token: string }; Returns: boolean }
      conferir_token_reconciliacao: {
        Args: { _token: string }
        Returns: boolean
      }
      confirmar_aviso_encerramento_alunos: {
        Args: {
          _canal: string
          _encerramento_id: string
          _enviados?: number
          _lote: string
          _user_ids?: string[]
        }
        Returns: number
      }
      consentir_biometria: { Args: { _aluno_id: string }; Returns: string }
      consentir_fotos_postural: { Args: { _aluno_id: string }; Returns: string }
      consulta_aberta_do_aluno: {
        Args: { _consulta_id: string }
        Returns: {
          aluno_id: string
          aviso_d3_em: string | null
          created_at: string
          data_prevista: string
          id: string
          link_chamada: string | null
          marcada_para: string | null
          organization_id: string
          proximo_passo: string | null
          registrada_em: string | null
          registrada_por: string | null
          resumo: string | null
          status: string
          tipo: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "consultas_metodo"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      consultar_pedido_responsavel: {
        Args: { _token_hash: string }
        Returns: Json
      }
      conta_da_equipe_arkefit: {
        Args: { _user_id: string }
        Returns: {
          email: string
          estado: string
          nome: string
        }[]
      }
      conta_da_matricula_publica_nao_confirmada: {
        Args: { _user_id: string }
        Returns: boolean
      }
      conta_por_email: {
        Args: { _email: string }
        Returns: {
          ultimo_acesso: string
          user_id: string
        }[]
      }
      conversa_para_sugestao: {
        Args: { _aluno_id: string; _limite?: number }
        Returns: string
      }
      convidar_parceiro_autonomo: {
        Args: { _email: string; _organization_id: string }
        Returns: Json
      }
      cpf_sem_mascara: { Args: { _valor: string }; Returns: string }
      cpf_valido: { Args: { _cpf: string }; Returns: boolean }
      criar_catraca: {
        Args: { _localizacao?: string; _nome: string; _organization_id: string }
        Returns: Json
      }
      criar_instrucao_presencial: {
        Args: {
          _aluno_id: string
          _instrucao: string
          _prazo_horas?: number
          _prioridade?: Database["public"]["Enums"]["tarefa_prioridade"]
        }
        Returns: string
      }
      criar_pedido_responsavel: {
        Args: {
          _aluno_id: string
          _email: string
          _nome: string
          _propositos: string[]
        }
        Returns: Json
      }
      cuida_do_dinheiro: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      dados_contato_alunos_ronda: {
        Args: { _aluno_ids: string[] }
        Returns: {
          aluno_id: string
          data_nascimento: string
          metodo: boolean
          nome: string
          proximo_vencimento: string
          situacao: string
          telefone: string
          ultimo_acesso: string
        }[]
      }
      decidir_aprovacao_treino: {
        Args: { _aprovar: boolean; _id: string; _motivo?: string }
        Returns: string
      }
      definir_agente_comercial: {
        Args: { _agenda_url: string; _ativo: boolean }
        Returns: undefined
      }
      definir_agente_financeiro: {
        Args: { _ativo: boolean }
        Returns: undefined
      }
      definir_agente_implantacao: {
        Args: { _ativo: boolean }
        Returns: undefined
      }
      definir_carteira_recebimento: {
        Args: {
          _ator_user_id: string
          _organization_id: string
          _papel: string
          _wallet_id: string
        }
        Returns: string
      }
      definir_cobranca_conta_academia: {
        Args: {
          _ambiente: string
          _asaas_webhook_id: string
          _ator_user_id: string
          _ligar: boolean
          _organization_id: string
          _token_hash: string
        }
        Returns: Json
      }
      definir_comissao_parceira: {
        Args: { _organization_id: string; _percentual: number }
        Returns: undefined
      }
      definir_coordenador: {
        Args: { _coordenador: boolean; _member_id: string }
        Returns: undefined
      }
      definir_dia_checkin_semanal: {
        Args: { _aluno_id: string; _dia: number }
        Returns: undefined
      }
      definir_mensalidade_b2b: {
        Args: {
          _mudar_valor?: boolean
          _organization_id: string
          _plano?: Database["public"]["Enums"]["plano_b2b"]
          _valor_mensal?: number
        }
        Returns: undefined
      }
      definir_metas_aluno_metodo: {
        Args: {
          _aluno_id: string
          _meta_agua_ml: number
          _meta_semanal_dias: number
          _objetivo: string
        }
        Returns: undefined
      }
      definir_modo_regra_vigia: {
        Args: { _codigo: string; _modo: string }
        Returns: undefined
      }
      definir_professor_referencia: {
        Args: {
          _aluno_ids: string[]
          _organization_id: string
          _professor_id: string
        }
        Returns: number
      }
      definir_recebimento_parceira: {
        Args: {
          _chave_pix?: string
          _forma: string
          _organization_id: string
          _tipo_chave?: string
        }
        Returns: undefined
      }
      definir_repasse_organizacao: {
        Args: { _organization_id: string; _tipo: string; _valor: number }
        Returns: undefined
      }
      definir_repasse_por_nivel: {
        Args: {
          _nivel: Database["public"]["Enums"]["nivel_atacado"]
          _organization_id: string
          _tipo?: string
          _valor?: number
        }
        Returns: undefined
      }
      definir_vigia_ativo: { Args: { _ativo: boolean }; Returns: undefined }
      dia_e_esperado_treino: {
        Args: { _aluno_id: string; _dias_descanso: number[]; _isodow: number }
        Returns: boolean
      }
      dia_repasse_parceira: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      dias_da_parceira: {
        Args: { _organization_id: string }
        Returns: {
          avaliados: number
          data: string
          id: string
          local: string
        }[]
      }
      distribuir_alunos_sem_mentor: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      distribuir_alunos_sem_mentor_interno: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      documento_legal_vigente: {
        Args: { _tipo: Database["public"]["Enums"]["tipo_documento_legal"] }
        Returns: string
      }
      domingo_da_semana: { Args: { _dia: string }; Returns: string }
      dono_da_tarefa: {
        Args: {
          _aluno_id: string
          _tipo: Database["public"]["Enums"]["tarefa_tipo"]
        }
        Returns: string
      }
      eliminar_organizacao: {
        Args: { _arquivos: number; _contas: number; _encerramento_id: string }
        Returns: undefined
      }
      emails_alunos_organizacao: {
        Args: { _organization_id: string }
        Returns: {
          aluno_id: string
          email: string
        }[]
      }
      emails_da_area: {
        Args: { _area: string }
        Returns: {
          email: string
        }[]
      }
      emails_gestores_organizacao: {
        Args: { _organization_id: string }
        Returns: {
          email: string
        }[]
      }
      emails_socios_para_aviso: {
        Args: { _exceto: string[] }
        Returns: {
          email: string
        }[]
      }
      emails_superadmin: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
        }[]
      }
      emitir_token_leitura_do_mapa: {
        Args: { _mapa_id: string }
        Returns: string
      }
      encerramentos_vencidos: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          organizacao_nome: string
          organization_id: string
          proxima: string
        }[]
      }
      encerrar_parceria_autonomo: {
        Args: { _organization_id: string; _user_id: string }
        Returns: undefined
      }
      encerrar_trial_metodo_arke: {
        Args: { _aluno_id: string }
        Returns: undefined
      }
      enfileirar_aviso: {
        Args: { _org: string; _para: string; _ref: string; _tipo: string }
        Returns: undefined
      }
      entregar_comandos_gateway: {
        Args: { _catraca_id: string }
        Returns: {
          aluno_id: string | null
          catraca_id: string
          concluido_em: string | null
          entregue_em: string | null
          erro: string | null
          expira_em: string
          id: string
          lote: string | null
          motivo: string | null
          organization_id: string
          parametros: NonNullable<Json>
          resultado: Json | null
          solicitado_em: string
          solicitado_por: string | null
          status: string
          tipo: string
        }[]
        SetofOptions: {
          from: "*"
          to: "gateway_comandos"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      enviar_foto_rosto: {
        Args: { _aluno_id: string; _foto: string }
        Returns: number
      }
      envio_dentro_do_teto: {
        Args: { _bucket: string; _nome: string }
        Returns: boolean
      }
      equipe_arkefit_alguma_vez: {
        Args: { _user_id: string }
        Returns: boolean
      }
      equipe_arkefit_atual: { Args: { _user_id: string }; Returns: boolean }
      equipe_metodo: { Args: Record<PropertyKey, never>; Returns: boolean }
      escalar_tarefas_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      estado_conta_arkefit: { Args: { _user_id: string }; Returns: string }
      estimativa_corporal_visivel: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      excluir_aluno_da_academia: {
        Args: { _aluno_id: string; _ator: string }
        Returns: Json
      }
      executar_remocoes_fim_de_matricula: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      exigir_liberacao_consentimento: {
        Args: { _aluno_id: string; _proposito: string }
        Returns: undefined
      }
      expirar_comandos_gateway: {
        Args: { _catraca_id?: string }
        Returns: number
      }
      exportar_cadastros_equipe_arkefit: {
        Args: { _user_ids?: string[] }
        Returns: {
          agencia: string | null
          atualizado_por: string | null
          banco: string | null
          cargo: string | null
          conta: string | null
          conta_tipo: string | null
          cpf: string | null
          created_at: string
          ctps_numero: string | null
          ctps_serie: string | null
          data_entrada: string | null
          data_nascimento: string | null
          data_saida: string | null
          email_contato: string | null
          endereco_bairro: string | null
          endereco_cep: string | null
          endereco_cidade: string | null
          endereco_complemento: string | null
          endereco_logradouro: string | null
          endereco_numero: string | null
          endereco_uf: string | null
          estado_civil: string | null
          nacionalidade: string | null
          naturalidade_cidade: string | null
          naturalidade_uf: string | null
          nome_completo: string
          nome_mae: string | null
          nome_pai: string | null
          nome_social: string | null
          observacoes: string | null
          participacao_capital: number | null
          pis_pasep_nit: string | null
          pix_chave: string | null
          pix_tipo: string | null
          pj_cnpj: string | null
          pj_razao_social: string | null
          profissao: string | null
          regime_bens: string | null
          remuneracao_mensal: number | null
          rg_data_emissao: string | null
          rg_numero: string | null
          rg_orgao_emissor: string | null
          rg_uf: string | null
          socio_administrador: boolean | null
          telefone: string | null
          titulo_eleitor: string | null
          updated_at: string
          user_id: string
          vinculo_tipo: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "equipe_arkefit_cadastro"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      exportar_emails_pesquisa_mercado: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      exportar_trilha_auditoria: {
        Args: { _ate: string; _de: string }
        Returns: {
          acao: string
          chave: string
          detalhes: Json
          email_de_quem_fez: string
          email_hash: string
          entidade: string
          entidade_id: string
          ip: string
          ip_hash: string
          organizacao: string
          pessoa_id: string
          quando: string
          registro: string
          ultimo_em: string
        }[]
      }
      faixa_plataforma_config: {
        Args: { _chave: string }
        Returns: {
          inteiro: boolean
          maximo: number
          minimo: number
        }[]
      }
      faixa_temperatura_lead: { Args: { _pontos: number }; Returns: string }
      fase_elegivel: {
        Args: { _aluno_id: string }
        Returns: Database["public"]["Enums"]["fase_jornada"]
      }
      fechar_giros_pendentes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ganhos_da_parceira: {
        Args: { _organization_id: string }
        Returns: {
          data_pagamento: string
          forma: string
          id: string
          indicado: string
          motivo: string
          pago_em: string
          percentual: number
          previsto_em: string
          situacao: string
          status: string
          valor: number
          valor_mensalidade: number
        }[]
      }
      gerar_comissao_se_configurada: {
        Args: {
          _aluno_id: string
          _organization_id: string
          _origem_evento: string
          _tipo_evento: Database["public"]["Enums"]["comissao_tipo_evento"]
          _user_id: string
          _valor_base: number
        }
        Returns: undefined
      }
      gerar_fechamento_folha: {
        Args: { _competencia: string; _user_id: string }
        Returns: {
          competencia: string
          created_at: string
          data_pagamento: string | null
          id: string
          observacao: string | null
          organization_id: string
          status: Database["public"]["Enums"]["folha_pagamento_status"]
          updated_at: string
          user_id: string
          valor_base: number
          valor_comissoes: number
          valor_total: number
        }
        SetofOptions: {
          from: "*"
          to: "staff_folha_pagamentos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      gerar_lancamentos_recorrentes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_repasses_parceira: { Args: { _hoje?: string }; Returns: number }
      gerar_ronda_arkefit: { Args: { _data?: string }; Returns: number }
      gerar_ronda_do_dia: { Args: { _data?: string }; Returns: number }
      gerar_tarefas_acolhimento_elite: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_tarefas_atestado: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_tarefas_ativacao_pendente: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_tarefas_barreira_rotina: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_tarefas_engajamento_baixo: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      gerar_tarefas_inercia: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      gere_catracas: { Args: { _organization_id: string }; Returns: boolean }
      gestao_da_parceira: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      get_aceites_pendentes: {
        Args: { _organization_id?: string }
        Returns: {
          tipo: string
          versao: string
        }[]
      }
      get_atendimentos_mentor_organizacao: {
        Args: { _dias?: number; _limite?: number; _organization_id: string }
        Returns: {
          aluno_id: string
          aluno_nome: string
          concluida_em: string
          desfecho: string
          motivo: string
          tipo: Database["public"]["Enums"]["tarefa_tipo"]
        }[]
      }
      get_bloqueio_aluno: {
        Args: { _aluno_id: string }
        Returns: {
          aluno_id: string
          assinatura_status: string
          bloqueado: boolean
          cobrancas_vencidas: number
          invoice_url: string
          valor_em_aberto: number
          vencimento_mais_antigo: string
        }[]
      }
      get_bloqueio_organizacao: {
        Args: Record<PropertyKey, never>
        Returns: {
          bloqueada: boolean
          cobrancas_vencidas: number
          invoice_url: string
          modo: string
          organizacao_nome: string
          organization_id: string
          valor_em_aberto: number
          vencimento_mais_antigo: string
        }[]
      }
      get_cadastro_rosto: { Args: { _aluno_id: string }; Returns: Json }
      get_caixa_mensagens: {
        Args: { _organization_id: string }
        Returns: {
          aluno_id: string
          aluno_nome: string
          canal: string
          dieta_id: string
          nao_lidas: number
          plano: string
          ultima_em: string
          ultima_mensagem: string
          ultimo_remetente: string
        }[]
      }
      get_capacidade_mentores: {
        Args: Record<PropertyKey, never>
        Returns: {
          elites: number
          equivalentes: number
          integrados: number
          mentor_id: string
          mentor_nome: string
          teto: number
        }[]
      }
      get_carga_mentores: {
        Args: { _dias?: number }
        Returns: {
          abertas: number
          concluidas: number
          dentro_do_sla: number
          horas_ate_resposta_mediana: number
          mentor_id: string
          mentor_nome: string
          pct_sla: number
          por_semana: number
        }[]
      }
      get_carteira_mentor: {
        Args: { _limite?: number }
        Returns: {
          aluno_id: string
          aluno_nome: string
          anamnese_concluida: boolean
          atencao: string[]
          chamados_abertos: number
          chamados_atrasados: number
          constancia: number
          dias_inativo: number
          dieta_ativa: boolean
          fase: Database["public"]["Enums"]["fase_jornada"]
          mentor_id: string
          mentor_nome: string
          nao_lidas: number
          organizacao_nome: string
          organization_id: string
          plano: string
          progressao_bloqueada: boolean
          situacao_academia: string
          treino_ativo: boolean
          treino_validade_fim: string
        }[]
      }
      get_encerramento_organizacao: {
        Args: { _organization_id: string }
        Returns: {
          eliminacao_em: string
          etapa: string
          iniciativa: string
          motivo: string
          termino_em: string
        }[]
      }
      get_ficha_mentor: { Args: { _aluno_id: string }; Returns: Json }
      get_fila_mentor: {
        Args: { _limite?: number }
        Returns: {
          aluno_id: string
          aluno_nome: string
          atrasada: boolean
          constancia: number
          consulta: Json
          data_agendada: string
          dias_inativo: number
          fase: Database["public"]["Enums"]["fase_jornada"]
          motivo: string
          nao_lidas: number
          nivel: string
          organizacao_id: string
          organizacao_nome: string
          origem_evento: string
          prioridade: Database["public"]["Enums"]["tarefa_prioridade"]
          score: number
          score_anterior: number
          sla_prazo: string
          status: Database["public"]["Enums"]["tarefa_status"]
          tarefa_id: string
          tipo: Database["public"]["Enums"]["tarefa_tipo"]
          total_atrasadas: number
          total_fila: number
        }[]
      }
      get_historico_aluno: {
        Args: { _aluno_id: string; _limite?: number }
        Returns: {
          autor: string
          detalhe: string
          ocorrido_em: string
          ref_id: string
          tipo: string
          titulo: string
        }[]
      }
      get_implantacao_organizacao: {
        Args: { _organization_id: string }
        Returns: Json
      }
      get_jornada_aluno: {
        Args: { _aluno_id: string }
        Returns: {
          constancia: number
          elegivel: Database["public"]["Enums"]["fase_jornada"]
          motivo: string
        }[]
      }
      get_meu_acompanhamento: { Args: { _aluno_id: string }; Returns: Json }
      get_onboarding_organizacao: {
        Args: { _organization_id: string }
        Returns: {
          concluida: boolean
          detalhe: string
          etapa: string
        }[]
      }
      get_operacao_mentor: {
        Args: { _dias?: number }
        Returns: {
          abertas: number
          alunos_por_mentor: number
          alunos_sob_acompanhamento: number
          concluidas: number
          dentro_do_sla: number
          fora_do_sla: number
          horas_ate_resposta_media: number
          horas_ate_resposta_mediana: number
          mentores_ativos: number
          organizacoes_atendidas: number
          pct_sla: number
          tarefas_por_aluno_mes: number
          vencidas: number
        }[]
      }
      get_parceiros_autonomo: {
        Args: { _organization_id: string }
        Returns: {
          desde: string
          email: string
          nome: string
          papel: string
          status: string
          user_id: string
        }[]
      }
      get_reconheca_mentor: {
        Args: Record<PropertyKey, never>
        Returns: {
          aluno_id: string
          aluno_nome: string
          mentor_id: string
          organizacao_id: string
          organizacao_nome: string
          score: number
          telefone: string
        }[]
      }
      get_superadmin_acessos_catraca: {
        Args: {
          _ate?: string
          _catraca_id?: string
          _desde?: string
          _limite?: number
          _organization_id?: string
          _resultado?: string
        }
        Returns: {
          academia: string
          aluno_ref: string
          catraca: string
          credencial: string
          giro: string
          id: string
          ocorrido_em: string
          parceiro_externo: string
          resultado: string
          validado_offline: boolean
        }[]
      }
      get_superadmin_adocao_metodologia: {
        Args: Record<PropertyKey, never>
        Returns: {
          alunos_metodo_arke: number
          alunos_total: number
          anamnese_concluida: number
          anamnese_pct: number
          checkin_30d: number
          checkin_pct: number
          com_dieta_ativa: number
          com_treino_ativo: number
          desfecho_pct: number
          nome: string
          nutricao_contratada: number
          nutricao_pct: number
          organization_id: string
          plano_b2b: Database["public"]["Enums"]["plano_b2b"]
          score_adocao: number
          status: Database["public"]["Enums"]["org_status"]
          tarefas_com_desfecho_30d: number
          tarefas_concluidas_30d: number
          tarefas_vencidas_abertas: number
          treino_pct: number
        }[]
      }
      get_superadmin_alunos_trial: {
        Args: { _organization_id: string }
        Returns: {
          aluno_id: string
          assinatura_status: string
          metodo_arke_status: string
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          nome: string
          trial_fim: string
        }[]
      }
      get_superadmin_assistente_numeros: {
        Args: { _dias?: number }
        Returns: Json
      }
      get_superadmin_avaliacoes_atendimento: {
        Args: { _dias?: number }
        Returns: Json
      }
      get_superadmin_biometria: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          alunos_com_identificador: number
          consentimentos_texto_antigo: number
          consentimentos_vigentes: number
          organization_id: string
          remocoes_em_andamento: number
          remocoes_paradas: number
          revogacoes_30d: number
          tarefas_equipamento_abertas: number
        }[]
      }
      get_superadmin_capacidade: {
        Args: Record<PropertyKey, never>
        Returns: {
          detalhe: string
          limite_mb: number
          nome: string
          percentual: number
          situacao: string
          usado_mb: number
        }[]
      }
      get_superadmin_chamados_suporte: {
        Args: Record<PropertyKey, never>
        Returns: {
          acao: string
          artigos: string[]
          concluido_em: string
          contexto: Json
          created_at: string
          desfecho: string
          email: string
          id: string
          organizacao: string
          organization_id: string
          papel: string
          pergunta: string
          prazo: string
          proxima_checagem: string
          quem: string
          responsavel: string
          resposta_assistente: string
          tipo_organizacao: string
        }[]
      }
      get_superadmin_engajamento: {
        Args: { _ate: string; _de: string }
        Returns: {
          alunos: number
          com_checkin: number
          desafios_concluidos: number
          nome: string
          organization_id: string
          pontos_media: number
          pontos_total: number
          treinaram: number
        }[]
      }
      get_superadmin_equipamentos: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          acessos_hoje: number
          cache_alunos: number
          capacidades: string[]
          catraca: string
          catraca_id: string
          checkins_parceiro_mes: number
          comandos_falhos_7d: number
          comandos_pendentes: number
          contingencias_7d: number
          equipamentos: Json
          estado: string
          fila_offline: number
          modelo: string
          organization_id: string
          ponte: Json
          reportado_em: string
          situacao: string
          status_catraca: string
          ultima_sincronizacao: string
          ultimo_erro: string
          ultimo_erro_em: string
          ultimo_heartbeat_em: string
          versao: string
        }[]
      }
      get_superadmin_equipe_arkefit: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          cadastrado: boolean
          cref: string
          crn: string
          email: string
          estado: string
          mentor: boolean
          niveis: string[]
          nome: string
          papeis: string[]
          user_id: string
        }[]
      }
      get_superadmin_fila_global: {
        Args: Record<PropertyKey, never>
        Returns: {
          abertas: number
          concluidas_7d: number
          criticas_abertas: number
          escaladas: number
          horas_pendencia_mais_antiga: number
          organizacao_nome: string
          organization_id: string
          sem_responsavel: number
          status_org: Database["public"]["Enums"]["org_status"]
          vencidas: number
        }[]
      }
      get_superadmin_fila_mentor: {
        Args: Record<PropertyKey, never>
        Returns: {
          aluno_id: string
          aluno_nome: string
          nao_lidas: number
          organizacao_nome: string
          plano: string
          ultima_em: string
          ultima_mensagem: string
          ultimo_remetente: string
        }[]
      }
      get_superadmin_funil_conversao: {
        Args: { _meses?: number }
        Returns: {
          ativos: number
          cancelados: number
          em_trial: number
          inadimplentes: number
          safra: string
          suspensos: number
          taxa_churn_pct: number
          taxa_conversao_pct: number
          total_entradas: number
        }[]
      }
      get_superadmin_funil_sinais: {
        Args: Record<PropertyKey, never>
        Returns: {
          inadimplentes: number
          suspensos: number
          transicoes_30d: number
          trials_sem_prazo: number
          trials_total: number
          trials_vencidos: number
        }[]
      }
      get_superadmin_implantacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          asaas_conta_status: string
          chamado: Json
          concluida_em: string
          etapa_atual: string
          etapa_atual_desde: string
          etapas_feitas: number
          etapas_total: number
          evasao_meses: number
          iniciada_em: string
          nome: string
          organization_id: string
          status: string
          tipo: string
          ultima_mensagem: Json
        }[]
      }
      get_superadmin_organizacao_atividade: {
        Args: { _organization_id: string }
        Returns: {
          aluno_id: string
          aluno_nome: string
          data: string
          descricao: string
          responsavel_nome: string
          tipo: string
        }[]
      }
      get_superadmin_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          academias_ativas: number
          academias_total: number
          alunos_ativos_global: number
          arr_global: number
          checkins_mapa_total: number
          inadimplencia_pct: number
          mrr_global: number
          prescricoes_base_total: number
          retencao_tenants_pct: number
          take_rate_pct: number
        }[]
      }
      get_superadmin_perfis_simulaveis: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria: string
          email: string
          full_name: string
          organizacao_nome: string
          organization_id: string
          user_id: string
        }[]
      }
      get_superadmin_pesquisa_mercado: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          respondida_em: string
          respostas: Json
          versao: number
        }[]
      }
      get_superadmin_pontos_alunos: {
        Args: { _ate: string; _de: string; _organization_id: string }
        Returns: {
          aluno_id: string
          checkins: number
          constancia: number
          desafios: number
          nome: string
          total: number
        }[]
      }
      get_superadmin_profissionais_autonomos: {
        Args: Record<PropertyKey, never>
        Returns: {
          alunos_total: number
          created_at: string
          email: string
          especialidade: Database["public"]["Enums"]["app_role"]
          etapa_implantacao: string
          gestor_nome: string
          gestor_pendente: boolean
          gestor_user_id: string
          nome: string
          onboarding_completed: boolean
          organization_id: string
          parceiros: Json
          pode_excluir: boolean
          sem_gestor: boolean
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          telefone: string
          ultimo_acesso: string
        }[]
      }
      get_superadmin_receita_historica: {
        Args: { _meses?: number }
        Returns: {
          arr_contratado: number
          liquido_b2b: number
          mes: string
          mrr_contratado: number
          receita_b2b: number
          receita_mensalidades: number
          receita_metodo_arke: number
          receita_total: number
          repasse_arke: number
        }[]
      }
      get_superadmin_rotinas: {
        Args: Record<PropertyKey, never>
        Returns: {
          agendamento: string
          ativa: boolean
          execucoes_7d: number
          falhas_7d: number
          intervalo_esperado: string
          nome: string
          situacao: string
          ultima_execucao: string
          ultimo_erro: string
        }[]
      }
      get_superadmin_tenants: {
        Args: Record<PropertyKey, never>
        Returns: {
          alunos_total: number
          assinaturas_atrasadas: number
          cnpj_cpf: string
          created_at: string
          ficticia: boolean
          gestor_email: string
          mrr_organizacao: number
          nome: string
          organization_id: string
          plano_b2b: Database["public"]["Enums"]["plano_b2b"]
          slug: string
          status: Database["public"]["Enums"]["org_status"]
          telefone: string
          tipo: Database["public"]["Enums"]["organization_tipo"]
          trial_vencimento: string
          ultima_atividade: string
        }[]
      }
      get_superadmin_uso_ia: {
        Args: { _dias?: number }
        Returns: {
          agente: string
          chamadas: number
          custo_usd: number
          indisponiveis: number
          latencia_max_ms: number
          latencia_media_ms: number
          ok: number
          recusadas_trava: number
          sem_preco: boolean
          tokens_entrada: number
          tokens_saida: number
        }[]
      }
      get_superadmin_vigia: { Args: { _horas?: number }; Returns: Json }
      get_superadmin_webhooks_asaas: {
        Args: { _limite?: number }
        Returns: {
          asaas_event_id: string
          asaas_payment_id: string
          created_at: string
          erro: string
          id: string
          payload: Json
          processado: boolean
          processed_at: string
          resultado: string
          situacao: string
          tipo_evento: string
        }[]
      }
      get_superadmin_webhooks_asaas_resumo: {
        Args: Record<PropertyKey, never>
        Returns: {
          erros: number
          horas_desde_ultimo: number
          pendentes: number
          primeiro_evento_em: string
          sem_efeito: number
          total: number
          ultimas_24h: number
          ultimo_evento_em: string
        }[]
      }
      get_valor_mentor_organizacao: {
        Args: { _dias?: number; _organization_id: string }
        Returns: {
          alunos_alcancados: number
          alunos_no_metodo: number
          atendimentos_concluidos: number
          avancos_de_fase: number
          instrucoes_concluidas: number
          instrucoes_enviadas: number
          mensagens_trocadas: number
          pct_sla: number
        }[]
      }
      girar_token_catraca: { Args: { _catraca_id: string }; Returns: string }
      gravar_autoleitura_do_aluno: {
        Args: {
          _achados: Json
          _medidas: Json
          _pontos: Json
          _silhueta: Json
          _versao_regra: string
        }
        Returns: string
      }
      gravar_autoleitura_preconsulta: {
        Args: {
          _achados: Json
          _consulta_id: string
          _medidas: Json
          _pontos: Json
          _silhueta: Json
          _versao_regra: string
        }
        Returns: string
      }
      gravar_convite_equipe_arkefit: {
        Args: {
          _acesso: string
          _ator: string
          _cref?: string
          _crn?: string
          _niveis?: string[]
          _nome: string
          _papeis: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: undefined
      }
      gravar_leitura_postural_do_mapa: {
        Args: {
          _achados: Json
          _medidas: Json
          _pontos: Json
          _silhueta: Json
          _token: string
          _user_agent: string
          _versao_regra: string
        }
        Returns: string
      }
      gravar_mapa: {
        Args: {
          _aluno_id: string
          _caminho: string
          _faixa_idade: number
          _lead_comercial_id?: string
          _lead_id: string
          _organization_id: string
          _origem: string
          _primeira_conquista: number
          _primeiro_check: number
          _respondido_por: string
          _respostas: Json
          _tamanho: string
          _user_agent: string
        }
        Returns: string
      }
      gravar_mapa_publico: {
        Args: {
          _caminho: string
          _faixa_idade: number
          _nome: string
          _origem: string
          _primeira_conquista: number
          _primeiro_check: number
          _respostas: Json
          _slug: string
          _telefone: string
          _user_agent: string
        }
        Returns: Json
      }
      gravar_mapa_publico_do_dia: {
        Args: {
          _caminho: string
          _codigo: string
          _faixa_idade: number
          _nome: string
          _primeira_conquista: number
          _respostas: Json
          _telefone: string
          _user_agent: string
        }
        Returns: Json
      }
      gravar_score_do_aluno: {
        Args: { _aluno_id: string; _ref: string }
        Returns: number
      }
      gravar_scores_da_semana: { Args: { _ref?: string }; Returns: number }
      guardar_chave_subconta_asaas: {
        Args: { _chave: string; _organization_id: string }
        Returns: undefined
      }
      has_org_role: {
        Args: {
          _organization_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hash_texto_consentimento: {
        Args: { _proposito: string; _versao: string }
        Returns: string
      }
      hash_token_catraca: { Args: { _token: string }; Returns: string }
      horas_uteis_entre: {
        Args: { _ate: string; _de: string }
        Returns: number
      }
      idade_em: {
        Args: { _hoje: string; _nascimento: string }
        Returns: number
      }
      implantacao_etapas: {
        Args: { _organization_id: string }
        Returns: {
          concluida: boolean
          detalhe: string
          etapa: string
          ordem: number
          principal: boolean
        }[]
      }
      implantacoes_para_agente: {
        Args: Record<PropertyKey, never>
        Returns: {
          asaas_conferido_em: string
          asaas_conta_origem: string
          asaas_conta_status: string
          chamados: Json
          concluida_em: string
          emails: string[]
          etapa_atual: string
          etapa_atual_desde: string
          etapas: Json
          evasao_fim: string
          evasao_inicio: string
          iniciada_em: string
          mensagens: Json
          nome: string
          organization_id: string
          slug: string
          status: string
          tipo: string
        }[]
      }
      indicados_da_parceira: {
        Args: { _organization_id: string }
        Returns: {
          aderiu_em: string
          data_avaliacao: string
          dia_avaliacao_id: string
          etapa: string
          ganho_acumulado: number
          lead_id: string
          nome: string
        }[]
      }
      informar_data_nascimento: { Args: { _data: string }; Returns: number }
      iniciar_trial_metodo_arke: {
        Args: {
          _aluno_id: string
          _nivel: Database["public"]["Enums"]["nivel_atacado"]
        }
        Returns: {
          aluno_id: string
          asaas_subscription_id: string | null
          cancelada_em: string | null
          cancelada_por: string | null
          cancelamento_motivo: string | null
          cartao_atualizado_em: string | null
          cartao_atualizado_por: string | null
          cartao_bandeira: string | null
          cartao_final: string | null
          cartao_recusado_em: string | null
          comissao_parceira_percentual: number | null
          created_at: string
          fatura_pendente_url: string | null
          forma_pagamento: string
          forma_recebimento_parceira: string | null
          id: string
          nivel_atacado: Database["public"]["Enums"]["nivel_atacado"]
          organization_id: string
          parceira_id: string | null
          pausada_em: string | null
          pausada_por: string | null
          proxima_cobranca: string | null
          reconciliada_em: string | null
          status: Database["public"]["Enums"]["assinatura_status"]
          trial_fim: string | null
          updated_at: string
          valor_cobrado: number
          valor_repasse_arke: number | null
        }
        SetofOptions: {
          from: "*"
          to: "aluno_assinaturas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_org_member: {
        Args: { _organization_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_staff: {
        Args: { _organization_id: string; _user_id: string }
        Returns: boolean
      }
      janela_evasao_anterior: {
        Args: { _organization_id: string }
        Returns: {
          fim: string
          inicio: string
        }[]
      }
      leads_para_agente_comercial: {
        Args: { _limite?: number }
        Returns: {
          academia: string
          alunos_faixa: string
          categoria: string
          email: string
          etapa: string
          lead_id: string
          mensagem: string
          nome: string
          origem: string
          origem_detalhe: string
          sistema_atual: string
          token_parar: string
        }[]
      }
      leitura_do_caminho_postural: {
        Args: { _caminho: string }
        Returns: {
          aceite_em: string | null
          aceite_sha256: string | null
          aceite_user_agent: string | null
          aceite_versao: string | null
          achados: NonNullable<Json>
          aluno_id: string | null
          avaliacao_id: string | null
          descartados: NonNullable<Json>
          feita_em: string
          feita_por: string | null
          fotos_guardadas: boolean
          id: string
          lead_comercial_id: string | null
          lead_id: string | null
          medidas: NonNullable<Json>
          observacao: string | null
          organization_id: string
          pontos: NonNullable<Json>
          silhueta: Json | null
          versao_regra: string
        }
        SetofOptions: {
          from: "*"
          to: "leituras_posturais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ler_chave_subconta_asaas: {
        Args: { _organization_id: string }
        Returns: string
      }
      ler_credencial_parceiro: {
        Args: { _campo: string; _organization_id: string; _parceiro: string }
        Returns: string
      }
      levar_base_mapa_a_ronda: {
        Args: { _alunos: string[]; _lista: string; _organization_id: string }
        Returns: number
      }
      liberacao_leitura_postural: {
        Args: { _aluno_id: string }
        Returns: string
      }
      liberar_progressao_aluno: {
        Args: { _aluno_id: string; _observacao?: string }
        Returns: undefined
      }
      limite_padrao_plano: {
        Args: { _plano: Database["public"]["Enums"]["plano_b2b"] }
        Returns: number
      }
      limpar_acessos_catraca_antigos: {
        Args: { _lote?: number }
        Returns: number
      }
      limpar_dados_de_passagem: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      limpar_fotos_rosto_sem_uso: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      limpar_historicos_antigos: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      limpar_leads_comerciais_antigos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      limpar_pesquisa_mercado_emails: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      limpar_prime_eventos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      limpar_registros_acesso_aplicacao: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      listar_parceiros_externos_ativos: {
        Args: { _organization_id: string }
        Returns: {
          parceiro: string
        }[]
      }
      mapa_para_auditoria: { Args: { _aluno_id: string }; Returns: Json }
      mapear_visitante: {
        Args: {
          _caminho: string
          _faixa_idade: number
          _nome: string
          _organization_id: string
          _primeira_conquista: number
          _primeiro_check: number
          _respostas: Json
          _telefone: string
        }
        Returns: Json
      }
      marca_academia: { Args: { _slug: string }; Returns: Json }
      marca_do_usuario: { Args: { _user_id: string }; Returns: Json }
      marcar_consulta_metodo: {
        Args: { _consulta_id: string; _link?: string; _quando: string }
        Returns: undefined
      }
      marcar_implantacao_concluida: {
        Args: { _organization_id: string }
        Returns: undefined
      }
      marcar_lancamentos_atrasados: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      matricula_encerrada: { Args: { _aluno_id: string }; Returns: boolean }
      matricula_publica_org_permitida: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      mensalidades_para_aviso_de_cobranca: {
        Args: Record<PropertyKey, never>
        Returns: {
          aviso_cobranca_d1_em: string
          aviso_cobranca_d3_em: string
          mensalidade_id: string
          user_id: string
          vencimento: string
        }[]
      }
      mentor_com_menos_carga: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      metodo_ofertas_academia: {
        Args: { _organization_id: string }
        Returns: {
          nivel: string
          valor_varejo: number
        }[]
      }
      minimizar_aviso_asaas: { Args: { _payload: Json }; Returns: Json }
      motivo_nao_avanca: { Args: { _aluno_id: string }; Returns: string }
      mover_fase_jornada: {
        Args: {
          _aluno_id: string
          _fase: Database["public"]["Enums"]["fase_jornada"]
          _observacao?: string
        }
        Returns: Database["public"]["Enums"]["fase_jornada"]
      }
      navegador_da_requisicao: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      niveis_arkefit_abertos: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      nomes_para_anonimizar: {
        Args: { _organization_id: string }
        Returns: string[]
      }
      numeros_crm_arkefit: {
        Args: { _fim: string; _inicio: string }
        Returns: {
          apresentacoes: number
          frente: string
          ganhos: number
          leads_novos: number
          perdidos: number
          receita_nova: number
          responsavel_id: string
          soma_dias_ate_ganho: number
        }[]
      }
      numeros_ronda_academia: {
        Args: { _fim: string; _inicio: string; _organization_id: string }
        Returns: Json
      }
      obter_dia_avaliacao_publico: {
        Args: { _codigo: string }
        Returns: {
          data: string
          parceira: string
        }[]
      }
      obter_dias_previstos_semana: {
        Args: { _aluno_id: string; _meta_padrao: number }
        Returns: number
      }
      obter_engajamento_alunos_organizacao: {
        Args: Record<PropertyKey, never>
        Returns: {
          adesao_dieta_media: number
          aluno_id: string
          checkins_registrados: number
          dias_meta_agua_batida: number
          pontuacao: number
          treinos_concluidos: number
        }[]
      }
      obter_frequencia_catraca_organizacao: {
        Args: Record<PropertyKey, never>
        Returns: {
          frequencia_catraca_pct_7d: number
          tem_catraca_ativa: boolean
        }[]
      }
      obter_funil_conversao_organizacao: {
        Args: Record<PropertyKey, never>
        Returns: {
          alunos_aderiram_metodo: number
          alunos_anamnese_completa: number
          alunos_matriculados: number
          alunos_pos_mapa: number
        }[]
      }
      obter_ocupacao_turmas_organizacao: {
        Args: Record<PropertyKey, never>
        Returns: {
          agendamentos_mes: number
          lista_espera_mes: number
          taxa_ocupacao_pct: number
          turmas_ativas: number
          vagas_ofertadas_mes: number
        }[]
      }
      obter_organizacao_publica: {
        Args: { _slug: string }
        Returns: {
          nome: string
          organization_id: string
          planos: Json
        }[]
      }
      obter_perfis_publicos_org: {
        Args: Record<PropertyKey, never>
        Returns: {
          avatar_url: string
          full_name: string
          user_id: string
        }[]
      }
      obter_pontuacao_engajamento_mensal: {
        Args: Record<PropertyKey, never>
        Returns: {
          adesao_dieta_media: number
          checkins_registrados: number
          dias_meta_agua_batida: number
          dias_no_mes: number
          media_organizacao: number
          pontuacao_propria: number
          treinos_concluidos: number
        }[]
      }
      obter_proximo_evento_aluno: {
        Args: Record<PropertyKey, never>
        Returns: {
          data_agendada: string
          motivo: string
          sla_prazo: string
        }[]
      }
      obter_ranking_competicao: {
        Args: { p_competicao_id: string }
        Returns: {
          aluno_id: string
          nome: string
          valor: number
        }[]
      }
      obter_uso_limite_alunos: {
        Args: Record<PropertyKey, never>
        Returns: {
          alunos_ativos: number
          limite: number
          limite_padrao_do_plano: number
          organization_id: string
          plano: Database["public"]["Enums"]["plano_b2b"]
        }[]
      }
      onboarding_etapas_interno: {
        Args: { _organization_id: string }
        Returns: {
          concluida: boolean
          detalhe: string
          etapa: string
        }[]
      }
      organizacao_ficticia: { Args: { _org: string }; Returns: boolean }
      organizacao_inadimplente_b2b: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      organizacao_liberada: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      organizacao_nunca_usada: {
        Args: { _organization_id: string }
        Returns: boolean
      }
      organizacoes_para_briefing: {
        Args: Record<PropertyKey, never>
        Returns: {
          organization_id: string
          semana: string
        }[]
      }
      organizacoes_para_venda_metodo: {
        Args: Record<PropertyKey, never>
        Returns: {
          ficticia: boolean
          id: string
          metodo_direto: boolean
          nome: string
          repasse_negociado: boolean
        }[]
      }
      paga_depois_do_aviso: {
        Args: {
          _aviso_d1_em: string
          _aviso_d3_em: string
          _data_pagamento: string
        }
        Returns: boolean
      }
      painel_score_metodo: { Args: { _aluno_id: string }; Returns: Json }
      papeis_da_arkefit: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["app_role"][]
      }
      papel_prescreve_no_autonomo: {
        Args: { _o_que: string; _organization_id: string; _user_id: string }
        Returns: boolean
      }
      parar_agente_comercial: { Args: { _token: string }; Returns: undefined }
      parceiras_da_arkefit: {
        Args: Record<PropertyKey, never>
        Returns: {
          aderiram: number
          chave_pix_final: string
          comissao_definida: boolean
          comissao_percentual: number
          dias: number
          forma_recebimento: string
          ganhos_total: number
          id: string
          indicados: number
          nome: string
          slug: string
          status: string
          tem_carteira: boolean
        }[]
      }
      parceria_ativa: { Args: { _organization_id: string }; Returns: boolean }
      pedir_aprovacao_treino: {
        Args: {
          _aluno_id: string
          _itens: Json
          _mudanca: number
          _titulo: string
          _validade_fim?: string
          _validade_inicio?: string
        }
        Returns: string
      }
      perguntas_do_mapa: { Args: { _tamanho: string }; Returns: number[] }
      pesquisa_satisfacao_do_aluno: {
        Args: { _aluno_id: string }
        Returns: {
          data_matricula: string
          liberado: boolean
          ultima_resposta: string
          ultimo_adiamento: string
        }[]
      }
      pessoa_tem_outro_vinculo: {
        Args: { _aluno_id: string }
        Returns: boolean
      }
      plano_do_aluno: {
        Args: {
          _metodo: Database["public"]["Enums"]["metodo_arke_status"]
          _nivel: Database["public"]["Enums"]["nivel_atacado"]
        }
        Returns: string
      }
      plano_metodo_do_aluno: { Args: { _aluno_id: string }; Returns: string }
      planos_b2b_site: { Args: Record<PropertyKey, never>; Returns: Json }
      pode_acessar_atestado: { Args: { _caminho: string }; Returns: boolean }
      pode_apagar_documento_equipe_arkefit: {
        Args: { _caminho: string }
        Returns: boolean
      }
      pode_apagar_foto_postural: {
        Args: { _caminho: string }
        Returns: boolean
      }
      pode_conferir_leitura_postural: {
        Args: { _leitura_id: string }
        Returns: boolean
      }
      pode_gravar_foto_postural: {
        Args: { _caminho: string }
        Returns: boolean
      }
      pode_gravar_midia_exercicio: {
        Args: { _pasta: string }
        Returns: boolean
      }
      pode_gravar_termo_biometria: {
        Args: { _caminho: string }
        Returns: boolean
      }
      pode_prescrever_dieta_metodo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pode_prescrever_treino_metodo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pode_ver_cadastro_equipe_arkefit: {
        Args: { _user_id: string }
        Returns: boolean
      }
      pode_ver_documento_equipe_arkefit: {
        Args: { _caminho: string }
        Returns: boolean
      }
      pode_ver_foto_postural: { Args: { _caminho: string }; Returns: boolean }
      pode_ver_item_ronda:
        | {
            Args: { _organization_id: string; _responsavel_id: string }
            Returns: boolean
          }
        | {
            Args: {
              _fase: string
              _organization_id: string
              _responsavel_id: string
            }
            Returns: boolean
          }
      pontos_arke: {
        Args: { _aluno_id: string; _ate: string; _de: string }
        Returns: {
          checkins: number
          constancia: number
          desafios: number
          total: number
        }[]
      }
      pontos_arke_calcular: {
        Args: { _aluno_id: string; _ate: string; _de: string }
        Returns: {
          checkins: number
          constancia: number
          desafios: number
          total: number
        }[]
      }
      prazo_util: { Args: { _horas: number; _inicio: string }; Returns: string }
      preconsulta_preenchida: {
        Args: { _consulta_id: string }
        Returns: boolean
      }
      preparar_eliminacao_organizacao: {
        Args: { _encerramento_id: string }
        Returns: {
          user_id: string
        }[]
      }
      proxima_consulta_metodo: {
        Args: {
          _feita: string
          _plano: string
          _primeira: string
          _tipo_feito: string
        }
        Returns: {
          data_prevista: string
          tipo: string
        }[]
      }
      proximo_identificador_catraca: { Args: { _org: string }; Returns: string }
      publicar_contrato_matricula: {
        Args: { _conteudo: string; _organization_id: string; _titulo: string }
        Returns: string
      }
      publicar_dieta: {
        Args: { _aluno_id: string; _modelo_id: string; _titulo: string }
        Returns: string
      }
      publicar_treino: {
        Args: {
          _aluno_id: string
          _modelo_id: string
          _titulo: string
          _validade_fim?: string
          _validade_inicio?: string
        }
        Returns: string
      }
      publicar_treino_do_zero: {
        Args: {
          _aluno_id: string
          _itens: Json
          _titulo: string
          _validade_fim?: string
          _validade_inicio?: string
        }
        Returns: string
      }
      razao_abrir_pendencia: {
        Args: {
          p_centavos: number
          p_conciliacao: string
          p_motivo: string
          p_org: string
          p_prazo: string
          p_referencia: string
          p_tipo: string
        }
        Returns: undefined
      }
      razao_abrir_pendencias: {
        Args: { p_conciliacao: string }
        Returns: number
      }
      razao_balancete: {
        Args: { _mes: string }
        Returns: {
          conta_id: string
          creditos: number
          debitos: number
          natureza: string
          organizacao: string
          organization_id: string
          recurso: string
          saldo_final: number
          saldo_inicial: number
          tipo: string
        }[]
      }
      razao_centavos: { Args: { v: number }; Returns: number }
      razao_conta: { Args: { p_org: string; p_tipo: string }; Returns: string }
      razao_disputa: {
        Args: { p_ganha: boolean; p_payment_id: string }
        Returns: undefined
      }
      razao_fechar_mes: {
        Args: { _ciente?: boolean; _mes: string }
        Returns: undefined
      }
      razao_lancar: {
        Args: { p_evento: string; p_id: string; p_tabela: string }
        Returns: undefined
      }
      razao_lancar_movimento: {
        Args: {
          p_categoria: string
          p_centavos: number
          p_dia: string
          p_movimento: string
          p_org: string
        }
        Returns: undefined
      }
      razao_pendencia_assumir: {
        Args: { _acao: string; _pendencia: string; _prazo: string }
        Returns: undefined
      }
      razao_pendencia_fechar: {
        Args: {
          _ajuste_centavos?: number
          _conta?: string
          _desfecho: string
          _pendencia: string
          _proxima_checagem?: string
          _texto: string
        }
        Returns: undefined
      }
      razao_pernas: {
        Args: {
          p_confirmada_antes: boolean
          p_conta: string
          p_evento: string
          p_fora: boolean
          p_liquido: number
          p_origem: string
          p_repasse: number
          p_taxa: number
          p_valor: number
        }
        Returns: {
          centavos: number
          dono: string
          tipo: string
        }[]
      }
      razao_proximo_dia_util: { Args: { p_dia: string }; Returns: string }
      registrar_aceite: {
        Args: {
          _organization_id?: string
          _tipo: Database["public"]["Enums"]["tipo_documento_legal"]
          _user_agent?: string
        }
        Returns: string
      }
      registrar_aceite_responsavel: {
        Args: {
          _ator: string
          _hashes: Json
          _nome: string
          _propositos: string[]
          _sessao: string
          _token_hash: string
          _user_agent?: string
          _versoes: Json
        }
        Returns: number
      }
      registrar_alerta_catracas: { Args: { _itens: Json }; Returns: undefined }
      registrar_alerta_rotinas: { Args: { _itens: Json }; Returns: undefined }
      registrar_atividade_aluno: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_auditoria: {
        Args: {
          _acao: string
          _ator_user_id: string
          _detalhes?: Json
          _entidade: string
          _entidade_id: string
          _organizacao_nome: string
        }
        Returns: undefined
      }
      registrar_aviso_catracas: {
        Args: { _destinatario: string; _itens: Json }
        Returns: undefined
      }
      registrar_chamada: {
        Args: { _chave: string; _janela_seg: number; _limite: number }
        Returns: boolean
      }
      registrar_check_rota: {
        Args: {
          _canal?: string
          _comentario?: string
          _conversa_em?: string
          _item_id: string
          _notas: Json
        }
        Returns: Json
      }
      registrar_conferencia_asaas_implantacao: {
        Args: { _organization_id: string; _status: string }
        Returns: undefined
      }
      registrar_consentimento_biometria_termo: {
        Args: { _aluno_id: string; _termo_arquivo: string }
        Returns: string
      }
      registrar_consulta_metodo: {
        Args: {
          _consulta_id: string
          _desfecho: string
          _proximo_passo?: string
          _resumo?: string
        }
        Returns: string
      }
      registrar_contato_comercial: {
        Args: {
          _agendado_para?: string
          _apresentacao_em?: string
          _canal: string
          _comentario: string
          _item_id: string
          _lead_id?: string
          _objecao?: string
          _resultado: string
        }
        Returns: string
      }
      registrar_contato_ronda: {
        Args: {
          _agendado_para?: string
          _canal: string
          _comentario: string
          _item_id: string
          _objecao?: string
          _resultado: string
        }
        Returns: string
      }
      registrar_etapa_implantacao: {
        Args: { _agora?: string; _etapa: string; _organization_id: string }
        Returns: string
      }
      registrar_execucao_agendada: {
        Args: { _erro?: string; _nome: string; _ok: boolean }
        Returns: undefined
      }
      registrar_falha_encerramento: {
        Args: { _encerramento_id: string; _erro: string }
        Returns: undefined
      }
      registrar_falha_login: {
        Args: {
          _email: string
          _email_hash: string
          _ip_hash: string
          _motivo: string
        }
        Returns: undefined
      }
      registrar_pesquisa_mercado: {
        Args: {
          _academia?: string
          _conhecer?: boolean
          _email?: string
          _ip_hash?: string
          _nome?: string
          _respostas: Json
          _resultado?: boolean
          _versao: number
        }
        Returns: string
      }
      registrar_presenca_qr: {
        Args: { _codigo: string; _organization_id: string }
        Returns: string
      }
      registrar_primeiro_acesso_aluno: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_resultado_assistente: {
        Args: { _pergunta_id: string; _resolveu: boolean }
        Returns: undefined
      }
      registrar_saida_asaas_pendente: {
        Args: {
          _aluno_id: string
          _ambiente?: string
          _conta_da_academia?: boolean
          _erro: string
          _organization_id: string
          _outras_matriculas?: string[]
          _outros_vinculos: boolean
          _user_id: string
        }
        Returns: undefined
      }
      registrar_telemetria_gateway: {
        Args: { _catraca_id: string; _tel: Json }
        Returns: undefined
      }
      registrar_tentativa_matricula: {
        Args: { _ip_hash: string }
        Returns: number
      }
      registrar_transferencia_repasse: {
        Args: {
          _falha: string
          _referencia: string
          _repasse_id: string
          _transfer_id: string
        }
        Returns: undefined
      }
      registrar_venda_loja: {
        Args: {
          _aluno_id?: string
          _forma: string
          _produto_id: string
          _quantidade: number
        }
        Returns: string
      }
      registrar_visitante_avulso: {
        Args: {
          _aula?: string
          _catraca_id: string
          _forma?: string
          _nome: string
          _valor?: number
        }
        Returns: Json
      }
      registro_metodo_exigido: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      renomear_equipe_arkefit: {
        Args: { _nome: string; _user_id: string }
        Returns: undefined
      }
      repasse_arke: {
        Args: {
          _nivel_atacado?: string
          _organization_id: string
          _valor_cobrado: number
        }
        Returns: number
      }
      repasses_para_conferencia: {
        Args: Record<PropertyKey, never>
        Returns: {
          autorizado_em: string
          chave_pix: string
          chave_pix_tipo: string
          falha_motivo: string
          id: string
          itens: Json
          motivo_segurado: string
          organization_id: string
          pago_em: string
          parceira: string
          periodo: string
          saldo_anterior: number
          status: string
          tentativas: number
          valor: number
        }[]
      }
      reprocessar_nota_fiscal: {
        Args: { _nota_id: string }
        Returns: undefined
      }
      reservar_aviso_ao_aluno: {
        Args: {
          _aluno_id: string
          _canais: string[]
          _referencia: string
          _tipo: string
        }
        Returns: string
      }
      reservar_aviso_encerramento_alunos: {
        Args: { _encerramento_id: string; _limite?: number }
        Returns: {
          email: string
          lote: string
          metodo: boolean
          nome: string
          user_id: string
        }[]
      }
      reservar_aviso_preconsulta: {
        Args: { _consulta_id: string }
        Returns: boolean
      }
      reservar_avisos_pendentes: {
        Args: { _limite: number }
        Returns: {
          email: string
          id: string
          marcada_para: string
          nome: string
          para_user_id: string
          ref_id: string
          tipo: string
        }[]
      }
      reservar_mensagem_agente_comercial: {
        Args: { _etapa: string; _lead_id: string }
        Returns: string
      }
      reservar_mensagem_implantacao: {
        Args: {
          _agora?: string
          _chave: string
          _etapa: string
          _motivo: string
          _organization_id: string
          _tipo: string
        }
        Returns: boolean
      }
      reservar_taxa_implantacao: {
        Args: {
          _criada_por: string
          _organization_id: string
          _parcelas: number
          _primeiro_vencimento: string
          _valor_total: number
        }
        Returns: {
          situacao: string
          taxa_id: string
        }[]
      }
      reservar_transferencia_repasse: {
        Args: { _ator: string; _repasse_id: string; _valor_conferido: number }
        Returns: Json
      }
      responder_checkin_semanal: {
        Args: {
          _alimentacao: number
          _aluno_id: string
          _comentario?: string
          _dor?: boolean
          _energia: number
          _estresse: number
          _falta_justificada?: boolean
          _hidratacao: number
          _humor: number
          _precisa_ajuda?: boolean
          _sono: number
          _treinos_feitos: number
        }
        Returns: string
      }
      responder_mapa: {
        Args: {
          _aluno_id: string
          _caminho: string
          _faixa_idade: number
          _primeira_conquista: number
          _primeiro_check: number
          _respostas: Json
          _tamanho: string
        }
        Returns: string
      }
      responder_pesquisa_satisfacao: {
        Args: { _aluno_id: string; _comentario?: string; _nota: number }
        Returns: undefined
      }
      responder_preconsulta: {
        Args: {
          _cintura_cm?: number
          _como_esta?: string
          _conquistas?: string
          _consulta_id: string
          _dificuldades?: string
          _energia?: number
          _peso_kg?: number
          _sono?: number
        }
        Returns: string
      }
      responsaveis_comerciais: {
        Args: Record<PropertyKey, never>
        Returns: {
          nome: string
          user_id: string
        }[]
      }
      respostas_do_meu_mapa_de_lead: {
        Args: Record<PropertyKey, never>
        Returns: {
          respondido_em: string
          respostas: Json
        }[]
      }
      retirar_acesso_equipe_arkefit: {
        Args: { _user_id: string }
        Returns: Json
      }
      retirar_encerramento_organizacao: {
        Args: { _organization_id: string }
        Returns: undefined
      }
      revogar_aceite_responsavel: {
        Args: { _aluno_id: string; _proposito: string }
        Returns: undefined
      }
      revogar_consentimento_biometrico: {
        Args: { _aluno_id: string }
        Returns: {
          identificador_catraca: string
          organization_id: string
        }[]
      }
      revogar_consentimento_saude: {
        Args: { _aluno_id: string }
        Returns: undefined
      }
      revogar_fotos_postural: { Args: { _aluno_id: string }; Returns: string[] }
      rodar_operacao_mentor_diaria: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      rodar_operacao_mentor_semanal: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      rodar_ronda_arkefit: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      rodar_ronda_diaria: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      rotinas_para_alertar: {
        Args: Record<PropertyKey, never>
        Returns: {
          nome: string
          situacao: string
          tipo: string
          ultima_execucao: string
          ultimo_erro: string
        }[]
      }
      rotulo_consulta_metodo: { Args: { _tipo: string }; Returns: string }
      salvar_cadastro_equipe_arkefit: {
        Args: { _dados: Json; _user_id: string }
        Returns: Json
      }
      salvar_credencial_parceiro: {
        Args: {
          _ativo: boolean
          _identificador: string
          _organization_id: string
          _parceiro: string
          _segredos?: Json
        }
        Returns: Json
      }
      salvar_equipe_arkefit: {
        Args: {
          _ativo: boolean
          _cref: string
          _crn: string
          _mentor: boolean
          _niveis?: string[]
          _user_id: string
        }
        Returns: undefined
      }
      salvar_evasao_anterior: {
        Args: { _meses: Json; _organization_id: string }
        Returns: number
      }
      saude_plataforma: { Args: Record<PropertyKey, never>; Returns: Json }
      segurar_repasse_parceira: {
        Args: { _motivo: string; _repasse_id: string }
        Returns: undefined
      }
      sentinela_taxa_de_aceite: {
        Args: { _dias?: number }
        Returns: {
          aceitas: number
          aproveitamento_pct: number
          editadas: number
          ignoradas: number
          respondidas: number
          sugeridas: number
        }[]
      }
      sessao_cumpre_duas_etapas: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      sessao_simulada: { Args: Record<PropertyKey, never>; Returns: boolean }
      sessao_verificada: { Args: Record<PropertyKey, never>; Returns: boolean }
      sincronizar_situacao_por_mensalidade: {
        Args: Record<PropertyKey, never>
        Returns: {
          liberados: number
          marcados: number
        }[]
      }
      situacao_cobranca_conta_academia: {
        Args: { _organization_id: string }
        Returns: Json
      }
      situacao_financeira: { Args: never; Returns: Json }
      situacao_gateway: {
        Args: { _estado: string; _heartbeat: string; _reportado: string }
        Returns: string
      }
      situacao_idade: { Args: { _nascimento: string }; Returns: string }
      situacao_permite_app: {
        Args: {
          _desde: string
          _situacao: Database["public"]["Enums"]["situacao_aluno_academia"]
        }
        Returns: boolean
      }
      situacao_permite_app_em: {
        Args: {
          _desde: string
          _momento: string
          _situacao: Database["public"]["Enums"]["situacao_aluno_academia"]
        }
        Returns: boolean
      }
      sla_mentor_horas: {
        Args: { _prioridade: Database["public"]["Enums"]["tarefa_prioridade"] }
        Returns: number
      }
      solicitar_comando_gateway: {
        Args: {
          _aluno_id?: string
          _catraca_id: string
          _motivo?: string
          _parametros?: Json
          _tipo: string
        }
        Returns: string
      }
      superadmin_resetar_tokens_gateway: {
        Args: { _organization_id: string }
        Returns: number
      }
      tarefa_da_gestao: { Args: { _tipo: string }; Returns: boolean }
      tarefa_de_saude: { Args: { _tipo: string }; Returns: boolean }
      temperatura_lead_comercial: {
        Args: {
          _agora?: string
          _apresentacao_em: string
          _origem: string
          _status: string
          _status_desde: string
          _ultimo_contato: string
        }
        Returns: number
      }
      texto_sem_acento: { Args: { _t: string }; Returns: string }
      uf_brasileira: { Args: { _uf: string }; Returns: boolean }
      ultimos_contatos_leads: {
        Args: Record<PropertyKey, never>
        Returns: {
          lead_id: string
          ultimo: string
        }[]
      }
      usuario_do_aluno_para_aviso: { Args: { _aluno: string }; Returns: string }
      valor_mensal_b2b: { Args: { _organization_id: string }; Returns: number }
      valor_recontado_repasse: {
        Args: { _repasse_id: string }
        Returns: number
      }
      varrer_avanco_fases: {
        Args: Record<PropertyKey, never>
        Returns: {
          avaliados: number
          avancados: number
        }[]
      }
      verificar_orfaos: {
        Args: Record<PropertyKey, never>
        Returns: {
          coluna: string
          orfaos: number
          tabela: string
        }[]
      }
      verificar_remocao_concluida: {
        Args: { _lote: string }
        Returns: undefined
      }
      versao_aceite_mapa: { Args: Record<PropertyKey, never>; Returns: string }
      versao_aceite_mapa_dia: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_aceite_postural_lead: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_consentimento_biometrico: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_consentimento_fotos_postural: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_consentimento_ia: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_consentimento_rosto: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_consentimento_saude: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      versao_proposito_responsavel: {
        Args: { _proposito: string }
        Returns: string
      }
      vigia_ativo: { Args: Record<PropertyKey, never>; Returns: boolean }
      vigia_avisos_pendentes: {
        Args: Record<PropertyKey, never>
        Returns: {
          acao: string
          descricao: string
          desde: string
          id: number
          regra: string
          tipo: string
          titulo: string
        }[]
      }
      vigia_classificar_erro: { Args: { _msg: string }; Returns: string }
      vigia_concluir_acao: {
        Args: {
          _acao_id: number
          _comando_id: string
          _detalhe: string
          _resultado: string
        }
        Returns: undefined
      }
      vigia_detectar: {
        Args: Record<PropertyKey, never>
        Returns: {
          alvo: string
          contexto: Json
          descricao: string
          organization_id: string
          regra: string
        }[]
      }
      vigia_dispensar: {
        Args: {
          _id: number
          _indice?: number
          _motivo?: string
          _origem: string
        }
        Returns: undefined
      }
      vigia_enviar_ordem: {
        Args: {
          _catraca: string
          _lote: string
          _motivo: string
          _parametros: Json
          _tipo: string
        }
        Returns: Json
      }
      vigia_executar: {
        Args: { _alvo: string; _contexto: Json; _ferramenta: string }
        Returns: Json
      }
      vigia_fechar_acoes_sem_desfecho: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      vigia_ferramenta_executavel: {
        Args: { _ferramenta: string }
        Returns: boolean
      }
      vigia_gateways: {
        Args: Record<PropertyKey, never>
        Returns: {
          academia: string
          capacidades: string[]
          catraca: string
          catraca_id: string
          estado: string
          fila: number
          min_sem_sinal: number
          organization_id: string
          reportado_em: string
          situacao: string
          ultima_sincronizacao: string
          versao_1: boolean
        }[]
      }
      vigia_marcar_avisadas: { Args: { _ids: number[] }; Returns: undefined }
      vigia_preparar_aprovacao: {
        Args: { _id: number; _indice: number; _origem: string; _uid: string }
        Returns: Json
      }
      vigia_quadro: { Args: Record<PropertyKey, never>; Returns: Json }
      vigia_reenviar_remocao: {
        Args: { _catraca: string; _lote: string }
        Returns: Json
      }
      vigia_registrar_analise: {
        Args: {
          _analise: Json
          _assinatura: string
          _latencia_ms: number
          _mapa: Json
          _modelo: string
          _motivo: string
          _quadro: Json
          _status: string
          _tokens_entrada: number
          _tokens_saida: number
        }
        Returns: number
      }
      vigia_resolver_nomes: {
        Args: { _mapa: Json; _texto: string }
        Returns: string
      }
      vigia_resumo_interno: { Args: { _horas?: number }; Returns: Json }
      vigia_rodar_rotina: { Args: { _nome: string }; Returns: Json }
      vigia_rotina_repetivel: { Args: { _nome: string }; Returns: boolean }
      vigia_varrer: { Args: Record<PropertyKey, never>; Returns: Json }
      vincular_cobranca_venda_loja: {
        Args: { _cobranca_id: string; _venda_id: string }
        Returns: undefined
      }
      vincular_numero_catraca: {
        Args: { _aluno_id: string; _credencial: string; _numero: string }
        Returns: string
      }
    }
    Enums: {
      agendamento_status: "agendado" | "presente" | "cancelado" | "lista_espera"
      app_role:
        | "admin_arke"
        | "gestor"
        | "professor"
        | "nutricionista"
        | "aluno"
        | "superadmin"
        | "recepcao"
      assinatura_status:
        | "ativa"
        | "atrasada"
        | "cancelada"
        | "trial"
        | "pausada"
      checkin_status:
        | "funcionando_bem"
        | "preciso_ajuste"
        | "com_dificuldade"
        | "quero_falar_com_alguem"
      cobranca_avulsa_tipo:
        | "taxa_matricula"
        | "avaliacao_fisica"
        | "personal"
        | "diaria"
        | "produto"
        | "outro"
      comissao_status: "pendente" | "pago"
      comissao_tipo_evento: "matricula_academia" | "adesao_metodo_arke"
      competicao_metrica:
        | "pontos_desafios"
        | "treinos_concluidos"
        | "km_total"
        | "dieta_adesao_media"
        | "pontos_arke"
      desafio_tipo:
        | "sem_doce"
        | "sem_alcool"
        | "consumo_agua"
        | "numero_treinos"
        | "modalidades"
        | "desempenho_dieta"
        | "livre"
      fase_jornada: "mapa" | "base" | "rota" | "apex" | "legado"
      folha_pagamento_status: "pendente" | "pago"
      folha_tipo: "salario_fixo" | "pro_labore" | "comissionado"
      forma_pagamento_mensalidade:
        | "dinheiro"
        | "pix"
        | "cartao"
        | "boleto"
        | "transferencia"
        | "outro"
      lancamento_financeiro_tipo: "receita" | "despesa"
      lancamento_status: "pendente" | "pago" | "atrasado" | "cancelado"
      metodo_arke_status: "sem_adesao" | "ativo" | "cancelado"
      motivo_dificuldade:
        | "tempo"
        | "execucao"
        | "alimentacao"
        | "desconforto_dor"
        | "motivacao"
      nivel_atacado: "essencial" | "integrado" | "elite"
      org_status: "trial" | "ativo" | "inadimplente" | "suspenso" | "cancelado"
      organization_tipo: "academia" | "profissional_autonomo" | "studio"
      pagamento_status:
        | "pendente"
        | "confirmado"
        | "atrasado"
        | "estornado"
        | "cancelado"
      periodicidade_plano_academia:
        | "mensal"
        | "trimestral"
        | "semestral"
        | "anual"
      plano_b2b:
        | "starter"
        | "growth"
        | "enterprise"
        | "redes"
        | "custom"
        | "autonomo"
      provedor_nutricao: "nenhum" | "nutricionista_academia" | "equipe_arke"
      provedor_treino: "academia_propria" | "personal_parceiro" | "equipe_arke"
      recorrencia_tipo: "nenhuma" | "mensal"
      remetente_mentor: "aluno" | "mentor"
      remetente_tipo_dieta: "aluno" | "nutricionista"
      remetente_tipo_treino: "aluno" | "treinador"
      situacao_aluno_academia: "em_dia" | "inadimplente" | "pausado"
      status_matricula_academia: "ativa" | "pausada" | "cancelada"
      status_mensalidade:
        | "pendente"
        | "confirmado"
        | "atrasado"
        | "estornado"
        | "cancelado"
      tarefa_prioridade: "baixa" | "media" | "alta" | "critica"
      tarefa_status:
        | "aberta"
        | "em_andamento"
        | "aguardando"
        | "concluida"
        | "cancelada"
      tarefa_tipo:
        | "ativacao"
        | "anamnese"
        | "dor"
        | "barreira"
        | "ajuste"
        | "outro"
        | "cobranca"
        | "acolhimento_elite"
        | "engajamento_baixo"
        | "atestado"
        | "inercia"
        | "ciclo_travado"
        | "instrucao_presencial"
        | "equipamento"
        | "avaliacao_baixa"
        | "ajuste_plano"
      tipo_documento_legal: "termos_uso" | "privacidade" | "contrato_academia"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      agendamento_status: ["agendado", "presente", "cancelado", "lista_espera"],
      app_role: [
        "admin_arke",
        "gestor",
        "professor",
        "nutricionista",
        "aluno",
        "superadmin",
        "recepcao",
      ],
      assinatura_status: ["ativa", "atrasada", "cancelada", "trial", "pausada"],
      checkin_status: [
        "funcionando_bem",
        "preciso_ajuste",
        "com_dificuldade",
        "quero_falar_com_alguem",
      ],
      cobranca_avulsa_tipo: [
        "taxa_matricula",
        "avaliacao_fisica",
        "personal",
        "diaria",
        "produto",
        "outro",
      ],
      comissao_status: ["pendente", "pago"],
      comissao_tipo_evento: ["matricula_academia", "adesao_metodo_arke"],
      competicao_metrica: [
        "pontos_desafios",
        "treinos_concluidos",
        "km_total",
        "dieta_adesao_media",
        "pontos_arke",
      ],
      desafio_tipo: [
        "sem_doce",
        "sem_alcool",
        "consumo_agua",
        "numero_treinos",
        "modalidades",
        "desempenho_dieta",
        "livre",
      ],
      fase_jornada: ["mapa", "base", "rota", "apex", "legado"],
      folha_pagamento_status: ["pendente", "pago"],
      folha_tipo: ["salario_fixo", "pro_labore", "comissionado"],
      forma_pagamento_mensalidade: [
        "dinheiro",
        "pix",
        "cartao",
        "boleto",
        "transferencia",
        "outro",
      ],
      lancamento_financeiro_tipo: ["receita", "despesa"],
      lancamento_status: ["pendente", "pago", "atrasado", "cancelado"],
      metodo_arke_status: ["sem_adesao", "ativo", "cancelado"],
      motivo_dificuldade: [
        "tempo",
        "execucao",
        "alimentacao",
        "desconforto_dor",
        "motivacao",
      ],
      nivel_atacado: ["essencial", "integrado", "elite"],
      org_status: ["trial", "ativo", "inadimplente", "suspenso", "cancelado"],
      organization_tipo: ["academia", "profissional_autonomo", "studio"],
      pagamento_status: [
        "pendente",
        "confirmado",
        "atrasado",
        "estornado",
        "cancelado",
      ],
      periodicidade_plano_academia: [
        "mensal",
        "trimestral",
        "semestral",
        "anual",
      ],
      plano_b2b: [
        "starter",
        "growth",
        "enterprise",
        "redes",
        "custom",
        "autonomo",
      ],
      provedor_nutricao: ["nenhum", "nutricionista_academia", "equipe_arke"],
      provedor_treino: ["academia_propria", "personal_parceiro", "equipe_arke"],
      recorrencia_tipo: ["nenhuma", "mensal"],
      remetente_mentor: ["aluno", "mentor"],
      remetente_tipo_dieta: ["aluno", "nutricionista"],
      remetente_tipo_treino: ["aluno", "treinador"],
      situacao_aluno_academia: ["em_dia", "inadimplente", "pausado"],
      status_matricula_academia: ["ativa", "pausada", "cancelada"],
      status_mensalidade: [
        "pendente",
        "confirmado",
        "atrasado",
        "estornado",
        "cancelado",
      ],
      tarefa_prioridade: ["baixa", "media", "alta", "critica"],
      tarefa_status: [
        "aberta",
        "em_andamento",
        "aguardando",
        "concluida",
        "cancelada",
      ],
      tarefa_tipo: [
        "ativacao",
        "anamnese",
        "dor",
        "barreira",
        "ajuste",
        "outro",
        "cobranca",
        "acolhimento_elite",
        "engajamento_baixo",
        "atestado",
        "inercia",
        "ciclo_travado",
        "instrucao_presencial",
        "equipamento",
        "avaliacao_baixa",
        "ajuste_plano",
      ],
      tipo_documento_legal: ["termos_uso", "privacidade", "contrato_academia"],
    },
  },
} as const
