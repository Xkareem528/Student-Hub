const form=document.querySelector("#tofas-form"),result=document.querySelector("#tofas-result"),button=form.querySelector("button");
form.addEventListener("submit",async event=>{event.preventDefault();result.textContent="";result.classList.remove("error");button.disabled=true;button.textContent="جاري إرسال الطلب...";
const values=Object.fromEntries(new FormData(form).entries());
try{const response=await fetch("https://student-hub.kareemahmedhussein4.workers.dev/api/tofas/submit",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(values)});const data=await response.json().catch(()=>({}));if(!response.ok||!data.ok)throw new Error(data.message||"تعذر إرسال الطلب.");
form.reset();result.textContent="تم إرسال طلبك بنجاح. سنساعدك في الاستعداد للامتحان في الموعد الذي طلبته.";}catch(error){result.textContent=error.message||"حدث خطأ، حاول مرة أخرى.";result.classList.add("error");}finally{button.disabled=false;button.textContent="إرسال طلب المراجعة";}});
