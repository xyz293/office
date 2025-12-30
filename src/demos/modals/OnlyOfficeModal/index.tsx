/* eslint-disable react-refresh/only-export-components */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable no-unused-vars */
import {Modal} from "@/components/Modal";
import { OnlyOffice } from "@/components/OnlyOffice";

export default ({visible, setVisible}) => {

  return <Modal
    title={"onlyOffice 组件展示"}
    width={1200}
    visible={visible} onCancel={() => setVisible(false)}
    bodyStyle={{ height: '70vh' }}
    onOk={() => setVisible(false)}
  >
    <OnlyOffice fileName="test.docx" />

  </Modal>
}