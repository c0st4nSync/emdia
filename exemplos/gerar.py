# Gera os arquivos de exemplo (dados inventados). Rodar com: python exemplos/gerar.py
import datetime as dt, pathlib
from openpyxl import Workbook

here = pathlib.Path(__file__).parent
HEAD = ['Data', 'Tipo', 'Categoria', 'Descrição', 'Valor', 'Forma de Pagamento', 'Destino', 'Quem gastou']

wb = Workbook(); ws = wb.active; ws.title = 'Lançamentos'; ws.append(HEAD)
for r in [
    ['02/12/2026', 'Despesa', 'Mercado', 'Supermercado Exemplo', '250,40', 'Débito', '', 'Ana'],
    ['03/12/2026', 'Despesa', 'saude', 'Drogaria Modelo', 'R$ 45,90', 'Pix', '', 'Clara'],
    ['04/12/2026', 'Despesa', '', 'Loja Inventada', '1.200,00', 'Crédito', '', ''],
    ['05/12/2026', 'Receita Bônus', '', 'Venda de bicicleta', '300,00', '', 'Saldo Livre', ''],
    ['06/12/2026', 'Receita Bônus', '', 'Presente da vó', '100,00', '', '', ''],
    ['01/12/2026', 'Receita Fixa', '', 'Aluguel da garagem', '200,00', '', '', ''],
    ['31/02/2026', 'Despesa', 'Mercado', 'Data impossível', '10,00', 'Pix', '', ''],
]:
    ws.append(r)
ls = wb.create_sheet('Listas'); ls.append(['Categorias', 'Tipo', 'Forma de Pagamento', 'Destino'])
ls.append(['Mercado', 'Despesa', 'Pix', 'Meta'])
wb.save(here / 'modelo-preenchido.xlsx')

wb = Workbook(); ws = wb.active; ws.title = 'Extrato'
ws.append(['BANCO INVENTADO S.A.']); ws.append(['Extrato de dezembro (dados fictícios)']); ws.append([])
ws.append(['Data', 'Histórico', 'Valor'])
for d, h, v in [(1, 'PIX ENVIADO PADARIA FICTICIA', -18.5), (2, 'COMPRA DEBITO POSTO EXEMPLO', -150.0),
                (3, 'TED RECEBIDA CLIENTE INVENTADO', 800.0), (4, 'APLICACAO CDB', -500.0),
                (5, 'ENERGIA ELETRICA CIA EXEMPLO', -287.5), (6, 'SALDO DO DIA', 1000.0)]:
    ws.append([(dt.date(2026, 12, d) - dt.date(1899, 12, 30)).days, h, v])  # data como número serial
wb.create_sheet('Resumo').append(['Aba sem lançamentos'])
wb.save(here / 'banco-titulo-serial.xlsx')

(here / 'extrato-ponto-e-virgula.csv').write_bytes('\r\n'.join([
    'Data;Descrição;Débito;Crédito',
    '01/12/2026;Farmácia Fictícia;32,90;',
    '02/12/2026;"Feira da praça; banca 3";58,00;',
    '03/12/2026;PIX RECEBIDO PESSOA TESTE;;1.234,56',
    '04/12/2026;PAGAMENTO FATURA CARTAO;900,00;',
    '99/12/2026;Linha ilegível;1,00;',
]).encode('cp1252'))

(here / 'cartao-virgula.csv').write_bytes('\n'.join([
    'date,title,amount',
    '2026-12-01,Cinema Modelo,48.00',
    '2026-12-02,Restaurante Inventado,1234.56',
    '2026-12-03,Pagamento recebido,-500.00',
]).encode('utf-8-sig'))

def trn(d, amt, fit, memo):
    return f'<STMTTRN>\n<TRNTYPE>OTHER\n<DTPOSTED>{d}120000[-3:BRT]\n<TRNAMT>{amt}\n<FITID>{fit}\n<MEMO>{memo}\n</STMTTRN>\n'
(here / 'conta-sgml.ofx').write_bytes(('OFXHEADER:100\nDATA:OFXSGML\nVERSION:102\nENCODING:USASCII\nCHARSET:1252\n\n'
    '<OFX>\n<BANKMSGSRSV1>\n<STMTTRNRS>\n<STMTRS>\n<CURDEF>BRL\n<BANKACCTFROM>\n<BANKID>000\n<BRANCHID>0000\n<ACCTID>000000-0\n</BANKACCTFROM>\n<BANKTRANLIST>\n'
    + trn('20261201', '-89,90', 'A1', 'Condomínio Edifício Fictício') + trn('20261202', '-60.00', 'A2', 'PIX ENVIADO Salão da Esquina Ag 0000 Cc 00000-0')
    + trn('20261203', '-40.00', 'A3', 'Compra Livraria Imaginária') + trn('20261204', '40.00', 'A4', 'Estorno Livraria Imaginária')
    + '</BANKTRANLIST>\n</STMTRS>\n</STMTTRNRS>\n</BANKMSGSRSV1>\n</OFX>\n').encode('cp1252'))

def trnx(d, amt, fit, name):
    return f'<STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>{d}</DTPOSTED><TRNAMT>{amt}</TRNAMT><FITID>{fit}</FITID><NAME>{name}</NAME></STMTTRN>\n'
(here / 'cartao-parcelas.ofx').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<?OFX OFXHEADER="200" VERSION="211"?>\n'
    '<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CURDEF>BRL</CURDEF><CCACCTFROM><ACCTID>0000</ACCTID></CCACCTFROM><BANKTRANLIST>\n'
    + trnx('20261205', '-99.90', 'C1', 'LOJA FICTICIA 03/10') + trnx('20261206', '-35.00', 'C2', 'UBER *TRIP SAO PAULO BR')
    + trnx('20261207', '700.00', 'C3', 'Pagamento recebido')
    + '</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>\n', encoding='utf-8')
