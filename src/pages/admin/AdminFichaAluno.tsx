import { Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { FichaDoAluno } from "@/components/admin/FichaDoAluno";

/**
 * A ficha do aluno em tela própria, `/admin/alunos/:alunoId` (antes, a aba
 * lateral `AlunoPerfilSheet`). O "Voltar" leva de volta a quem abriu a ficha
 * (a lista de alunos, a fila, a equipe, o assistente); sem histórico (o link
 * aberto direto), cai na lista de alunos.
 */
export default function AdminFichaAluno() {
  const { alunoId } = useParams<{ alunoId: string }>();
  const navigate = useNavigate();
  const { key } = useLocation();
  if (!alunoId) return <Navigate to="/admin/alunos" replace />;
  // "default" é a primeira entrada do histórico desta aba: não há para onde voltar.
  const voltar = () => (key !== "default" ? navigate(-1) : navigate("/admin/alunos"));
  return <FichaDoAluno alunoId={alunoId} onVoltar={voltar} />;
}
