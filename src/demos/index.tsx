import {useState} from 'react'
import {Button, Space} from "antd";
import OnlyOfficeModal from "@/demos/modals/OnlyOfficeModal";

const Demos = () => {
  // onlyOffice 弹窗显示
  const [onlyOfficeVisible, setOnlyOfficeVisible] = useState(false);

  return (
    <>
      <Space style={{marginTop: 16}}>
        <Button type={"primary"} onClick={() => setOnlyOfficeVisible(true)}>
          OnlyOffice 组件展示
        </Button>

      </Space>
      <OnlyOfficeModal visible={onlyOfficeVisible} setVisible={setOnlyOfficeVisible}/>
    </>
  )
}

export default Demos;
