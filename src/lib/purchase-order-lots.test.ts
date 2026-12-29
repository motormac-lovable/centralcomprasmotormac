import {describe,it,expect,vi} from 'vitest';
vi.mock('@/lib/mail-transport.server',()=>({sendRawEmail:vi.fn(),mailReady:vi.fn()}));
import {modeloEmailPedido,emitirPedidoCompra} from './purchase-order.server';
import {generatePurchaseOrderPDF} from './purchase-order-pdf';
const lote={parent_id:'parent',numero:1,codigo_pai:'1234',total_itens:20,indices:[0,1]};
const card={id:'child',kind:'materiais',status:'pedidos_gerados',title:'#1234 - Lote 1',codigo_unico:'1234-L1',buyer_name:null,empresa:'DMMC',unidade:'Porto Alegre',data:{lote_cotacao:lote,pedido_compra:{numero:'PC9312260001'},itens:[{codigo:'A',material:'Item A',quantidade:'2'},{codigo:'B',material:'Item B',quantidade:'3'}]},suppliers:[{fornecedor:'Vencedor',email:'teste@example.com',chosen:true,valor:'50.00',proposta_path:'vencedor.pdf',itens_lote:[{valor_unitario:10,valor_total:20},{valor_unitario:10,valor_total:30}]}],attachments:[{name:'Vencedor antiga.pdf',path:'antiga.pdf'},{name:'Proposta correta.pdf',path:'vencedor.pdf'}]};
function adminFor(row:unknown){const maybeSingle=vi.fn().mockResolvedValue({data:row});const builder={select:vi.fn().mockReturnThis(),eq:vi.fn().mockReturnThis(),maybeSingle};return {from:vi.fn(()=>builder)};}
describe('pedido exclusivo de lote',()=>{
 it('modelo padrão anexa o PDF PC e exatamente a proposta vinculada ao vencedor',async()=>{const result=await modeloEmailPedido(adminFor(card) as never,'child');expect(result.anexos).toEqual(['PC9312260001.pdf','Proposta correta.pdf']);});
 it('não emite um terceiro pedido para o pai consolidado',async()=>{expect(await emitirPedidoCompra(adminFor({...card,data:{fracionamento:{total_itens:20}}}) as never,'parent')).toEqual({numero:null,email_status:null});});
 it('PDF identifica a solicitação original e o lote',()=>{expect(generatePurchaseOrderPDF(card,'PC9312260001').output()).toContain('#1234 - Lote 1');});
 it('sem proposta vinculada, o lote usa a mesma regra da solicitação normal',async()=>{const semVinculo={...card,suppliers:[{...card.suppliers[0],proposta_path:undefined}],attachments:[{name:'Orçamento Vencedor.pdf',path:'v.pdf'},{name:'Outro.pdf',path:'o.pdf'}]};const result=await modeloEmailPedido(adminFor(semVinculo) as never,'child');expect(result.anexos).toEqual(['PC9312260001.pdf','Orçamento Vencedor.pdf']);});
 it('PDF contém os valores de 20 e 30 reais dos dois itens exclusivos do lote',()=>{const pdf=generatePurchaseOrderPDF(card,'PC9312260001').output();expect(pdf).toContain('(20,00)');expect(pdf).toContain('(30,00)');expect(pdf).toContain('(50,00)');});
});
